const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

// Exercise form events and session readiness without emailing real guests.
function mount(
  file,
  name,
  auth,
  location = { origin: "https://club.tbr.travel", search: "", hash: "" },
) {
  let cursor = 0;
  const states = [];
  const effects = [];
  const exports = {};
  const jsx = (type, props) => ({ type, props });
  const imports = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useState(initial) {
        const i = cursor++;
        if (!(i in states)) states[i] = initial;
        return [
          states[i],
          (v) => {
            states[i] = v;
          },
        ];
      },
      useMemo: (f) => f(),
      useEffect: (f) => {
        effects.push(f);
      },
    },
    "next/link": { default: "a" },
    "@/lib/supabase/client": { createClient: () => ({ auth }) },
    "@/lib/auth/return-to": {
      safeReturnTo: (v) => (v?.startsWith("/member") ? v : ""),
    },
    "@/lib/auth/signup-error": {
      signupErrorMessage: () => "Please try again.",
    },
    "@/lib/utils": { cn: () => "" },
  };
  for (const [path, names] of Object.entries({
    button: ["Button"],
    input: ["Input"],
    label: ["Label"],
    card: ["Card", "CardContent", "CardDescription", "CardHeader", "CardTitle"],
  }))
    imports[`@/components/ui/${path}`] = Object.fromEntries(
      names.map((n) => [n, n]),
    );
  runInNewContext(
    ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    {
      exports,
      URLSearchParams,
      window: { location, history: { replaceState() {} } },
      FormData: class {
        constructor(form) {
          this.form = form;
        }
        get(key) {
          return this.form[key];
        }
      },
      require: (p) => {
        assert.ok(p in imports, p);
        return imports[p];
      },
    },
  );
  return {
    render() {
      cursor = 0;
      return exports[name]({});
    },
    async effect() {
      const effect = effects.shift();
      if (effect) effect();
      await new Promise((resolve) => setImmediate(resolve));
    },
  };
}
function find(node, predicate) {
  if (!node || typeof node !== "object") return;
  if (predicate(node)) return node;
  for (const child of [node.props?.children].flat(Infinity)) {
    const match = find(child, predicate);
    if (match) return match;
  }
}

test("forgot password sends trimmed email to the recovery callback and stays on clear success instructions", async () => {
  const calls = [];
  const app = mount(
    "components/forgot-password-form.tsx",
    "ForgotPasswordForm",
    {
      resetPasswordForEmail: async (...args) => {
        calls.push(args);
        return { error: null };
      },
    },
  );
  let tree = app.render();
  find(tree, (n) => n.props?.id === "email").props.onChange({
    target: { value: " guest@example.com " },
  });
  tree = app.render();
  await find(tree, (n) => n.type === "form").props.onSubmit({
    preventDefault() {},
  });
  tree = app.render();
  assert.equal(calls[0][0], "guest@example.com");
  const callback = new URL(calls[0][1].redirectTo);
  assert.equal(callback.origin, "https://club.tbr.travel");
  assert.equal(callback.pathname, "/auth/confirm");
  assert.equal(callback.searchParams.get("next"), "/auth/update-password");
  assert.match(JSON.stringify(tree), /Check your inbox and spam folder/);
  assert.match(JSON.stringify(tree), /Continue to reset password/);
  assert.equal(
    find(tree, (n) => n.type === "form"),
    undefined,
  );
});
test("password form waits for session verification before allowing a password change", async () => {
  const app = mount(
    "components/update-password-form.tsx",
    "UpdatePasswordForm",
    {
      getSession: async () => ({
        data: { session: { user: {} } },
        error: null,
      }),
    },
  );
  assert.match(JSON.stringify(app.render()), /Checking your password link/);
  await app.effect();
  assert.ok(find(app.render(), (n) => n.type === "form"));
});
test("a missing recovery session offers a fresh reset instead of an unusable form", async () => {
  const app = mount(
    "components/update-password-form.tsx",
    "UpdatePasswordForm",
    { getSession: async () => ({ data: { session: null }, error: null }) },
  );
  app.render();
  await app.effect();
  const tree = app.render();
  assert.equal(
    find(tree, (n) => n.type === "form"),
    undefined,
  );
  assert.ok(find(tree, (n) => n.props?.href === "/auth/forgot-password"));
});
test("an invalid legacy recovery fragment cannot fall back to an unrelated existing session", async () => {
  const app = mount(
    "components/update-password-form.tsx",
    "UpdatePasswordForm",
    {
      setSession: async () => ({ error: { message: "Expired" } }),
      getSession: () => assert.fail("Do not use an older session"),
    },
    {
      origin: "https://club.tbr.travel",
      search: "",
      hash: "#access_token=expired&refresh_token=expired",
    },
  );
  app.render();
  await app.effect();
  assert.match(JSON.stringify(app.render()), /expired or already been used/);
});
test("signup confirmation can be resent through the public auth client", async () => {
  const calls = [];
  const app = mount(
    "components/resend-confirmation-form.tsx",
    "ResendConfirmationForm",
    {
      resend: async (value) => {
        calls.push(value);
        return { error: null };
      },
    },
  );
  await find(app.render(), (n) => n.type === "form").props.onSubmit({
    preventDefault() {},
    currentTarget: { email: " guest@example.com " },
  });
  assert.equal(calls[0].type, "signup");
  assert.equal(calls[0].email, "guest@example.com");
  assert.equal(
    calls[0].options.emailRedirectTo,
    "https://club.tbr.travel/auth/confirm",
  );
  assert.match(
    JSON.stringify(app.render()),
    /If your account needs confirmation/,
  );
});

test("a verified recovery session saves the new password and follows role routing", async () => {
  const updates = [];
  const navigations = [];
  const app = mount(
    "components/update-password-form.tsx",
    "UpdatePasswordForm",
    {
      getSession: async () => ({
        data: { session: { user: {} } },
        error: null,
      }),
      updateUser: async (value) => {
        updates.push(value);
        return { error: null };
      },
    },
    {
      origin: "https://club.tbr.travel",
      search: "",
      hash: "",
      assign: (value) => navigations.push(value),
    },
  );
  app.render();
  await app.effect();
  let tree = app.render();
  find(tree, (n) => n.props?.autoComplete === "new-password").props.onChange({
    target: { value: "test-only-password" },
  });
  tree = app.render();
  // Confirm password is the remaining empty input.
  find(tree, (n) => n.type === "input" && n.props?.value === "").props.onChange(
    { target: { value: "test-only-password" } },
  );
  tree = app.render();
  await find(tree, (n) => n.type === "form").props.onSubmit({
    preventDefault() {},
  });
  assert.equal(updates[0].password, "test-only-password");
  assert.equal(navigations[0], "/auth/post-login");
});
