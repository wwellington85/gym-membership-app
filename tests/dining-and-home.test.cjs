const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
function load(path, imports = {}, globals = {}) {
  const exports = {};
  runInNewContext(
    ts.transpileModule(readFileSync(path, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    {
      exports,
      Date,
      Intl,
      AbortSignal,
      ...globals,
      require: (name) => {
        assert.ok(name in imports, name);
        return imports[name];
      },
    },
  );
  return exports;
}
const menu = load("lib/dining/menu.ts");
const snapshot = require("../lib/dining/snapshot.json");
const loader = load("lib/dining/server.ts", {
  "./snapshot.json": { default: snapshot },
});
const jsx = require("react/jsx-runtime");
const content = load("components/member/restaurant-menu.tsx", {
  "react/jsx-runtime": jsx,
});
function diningPage(requireMember) {
  return load("app/(member)/member/dining/page.tsx", {
    "react/jsx-runtime": jsx,
    "next/link": { default: "a" },
    "next/image": { default: () => null },
    "@/lib/access/server": { requireMember },
    "@/lib/dining/menu": menu,
    "@/lib/dining/server": loader,
    "@/components/member/restaurant-menu": content,
  }).default;
}

test("member dining renders each structured menu and its native tabs", async () => {
  let checks = 0;
  const page = diningPage(async () => checks++);
  for (const meal of menu.meals) {
    const data = loader.loadRestaurantMenu(meal);
    const markup = renderToStaticMarkup(
      await page({ searchParams: Promise.resolve({ meal }) }),
    );
    const html = (text) =>
      renderToStaticMarkup(React.createElement(React.Fragment, null, text));
    assert.ok(markup.includes(html(data.priceNote)));
    assert.ok(markup.includes(html(data.allergyNote)));
    assert.ok(data.sections.length);
    assert.equal(
      new Set(data.sections.map((s) => s.id)).size,
      data.sections.length,
    );
    for (const section of data.sections) {
      assert.ok(section.title.trim() && section.items.length);
      for (const item of section.items) {
        assert.ok(item.name.trim() && item.prices.length);
        for (const value of [
          item.name,
          item.description,
          item.note,
          section.note,
        ])
          assert.ok(markup.includes(html(value)));
        for (const price of item.prices) {
          assert.match(price.amount, /^\$\d+(?:\.\d{1,2})?$/);
          assert.ok(markup.includes(price.amount));
          assert.ok(markup.includes(html(price.label)));
        }
      }
    }
    assert.ok(
      markup.includes(`href="/member/dining?meal=${meal}" aria-current="page"`),
    );
    assert.ok(markup.includes("/member/experiences?kind=dinner"));
    assert.doesNotMatch(markup, /https?:\/\/tbr\.travel/);
  }
  assert.equal(checks, 3);
  assert.equal(menu.restaurantMeal("../private"), "breakfast");
  await assert.rejects(
    diningPage(async () => {
      throw Error("member required");
    })({}),
    /member required/,
  );
});

test("Home booking and gift updates are scoped to the signed-in member with status and cutoff filters", async () => {
  const calls = [];
  let failGift = false;
  const admin = {
    from: (table) => {
      const q = {
        select() {
          return this;
        },
        eq: (key, value) => {
          calls.push([table, key, value]);
          return q;
        },
        gte: (key, value) => {
          calls.push([table, key, value]);
          return q;
        },
        or: (value) => {
          calls.push([table, "or", value]);
          return q;
        },
        order() {
          return this;
        },
        limit() {
          return this;
        },
        maybeSingle: async () => {
          if (failGift && table === "reward_gifts") throw Error("offline");
          return { data: { id: table }, error: null };
        },
      };
      return q;
    },
  };
  const status = load("lib/membership/status.ts");
  const { loadHomeUpdates } = load("lib/member/home-updates.ts", {
    "@/lib/membership/status": status,
  });
  const result = await loadHomeUpdates(
    admin,
    "own-member",
    new Date("2026-11-16T03:10:00Z"),
  );
  assert.equal(result.error, false);
  for (const table of ["experience_bookings", "reward_gifts"])
    assert.ok(
      calls.some(
        (c) => c[0] === table && c[1] === "member_id" && c[2] === "own-member",
      ),
    );
  assert.ok(
    calls.some(
      (c) =>
        c[0] === "experience_bookings" &&
        c[1] === "status" &&
        c[2] === "confirmed",
    ),
  );
  assert.ok(
    calls.some(
      (c) =>
        c[0] === "reward_gifts" &&
        c[1] === "valid_until" &&
        c[2] === "2026-11-16",
    ),
  );
  assert.ok(
    calls.some((c) => c[1] === "or" && c[2].includes("start_minute.gt.1330")),
  );
  failGift = true;
  const partial = await loadHomeUpdates(
    admin,
    "own-member",
    new Date("2026-11-16T03:10:00Z"),
  );
  assert.equal(partial.error, true);
  assert.equal(partial.reward, null);
  assert.equal(partial.booking.id, "experience_bookings");
});
