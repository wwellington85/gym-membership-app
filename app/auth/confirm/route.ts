import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeReturnTo } from "@/lib/auth/return-to";
import { type EmailOtpType } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

function getSupabaseVerifyUrl() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return null;

  try {
    return new URL("/auth/v1/verify", supabaseUrl);
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const sp = url.searchParams;

  const code = sp.get("code");
  const token = sp.get("token");
  const token_hash = sp.get("token_hash");
  const type = sp.get("type") as EmailOtpType | null;
  const confirmationUrlRaw = sp.get("confirmation_url");

  // allow both next + returnTo
  const nextRaw = sp.get("next") ?? sp.get("returnTo") ?? "";
  const next =
    safeReturnTo(nextRaw) ||
    (type === "recovery" ? "/auth/update-password" : "/auth/post-login");

  // Some custom Supabase templates pass the full verification URL through
  // instead of linking to it directly. Accept that and hand off safely.
  if (confirmationUrlRaw) {
    try {
      const confirmationUrl = new URL(confirmationUrlRaw);
      const verifyUrl = getSupabaseVerifyUrl();

      if (
        verifyUrl &&
        confirmationUrl.origin === verifyUrl.origin &&
        confirmationUrl.pathname === verifyUrl.pathname
      ) {
        return NextResponse.redirect(confirmationUrl);
      }
    } catch {
      // fall through to normal auth handling below
    }
  }

  // Some templates also hit /auth/confirm with token + type. Redirect those
  // back to Supabase's verify endpoint so the rest of the flow still works.
  if (token && type) {
    const verifyUrl = getSupabaseVerifyUrl();
    if (verifyUrl) {
      verifyUrl.searchParams.set("token", token);
      verifyUrl.searchParams.set("type", type);
      verifyUrl.searchParams.set(
        "redirect_to",
        sp.get("redirect_to") ??
          `${url.origin}/auth/confirm${nextRaw ? `?next=${encodeURIComponent(nextRaw)}` : ""}`,
      );
      return NextResponse.redirect(verifyUrl);
    }
  }

  const supabase = await createClient();

  // PKCE flow (common modern magic link flow)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, url));
    }
    return NextResponse.redirect(
      new URL(`/auth/error?error=${encodeURIComponent(error.message)}`, url),
    );
  }

  // Opening an email must not consume its single-use token: email scanners
  // follow GET links too. Verification happens only after the guest submits.
  if (
    token_hash &&
    type &&
    ["email", "signup", "recovery", "invite"].includes(type)
  ) {
    const verify = new URL("/auth/verify", url);
    verify.searchParams.set("token_hash", token_hash);
    verify.searchParams.set("type", type);
    verify.searchParams.set("next", next);
    return NextResponse.redirect(verify);
  }
  return NextResponse.redirect(new URL("/auth/error", url));
}

export async function POST(request: NextRequest) {
  const url = new URL(request.url);
  // Only the confirmation form on this app may establish a session.
  const origin = request.headers.get("origin");
  // Next may normalize the request URL host (for example 127.0.0.1 to
  // localhost). The browser's Host header still identifies the same app.
  const host = request.headers.get("host");
  const sameHostOrigin = host ? `${url.protocol}//${host}` : url.origin;
  if (!origin || (origin !== url.origin && origin !== sameHostOrigin)) {
    return new NextResponse("Invalid origin", { status: 403 });
  }
  const form = await request.formData();
  const token_hash = String(form.get("token_hash") || "");
  const type = String(form.get("type") || "") as EmailOtpType;
  const next =
    safeReturnTo(String(form.get("next") || "")) ||
    (type === "recovery" ? "/auth/update-password" : "/auth/post-login");
  if (token_hash && ["email", "signup", "recovery", "invite"].includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) return NextResponse.redirect(new URL(next, url), 303);
  }
  // Never echo token-bearing query strings into an error URL.
  return NextResponse.redirect(new URL("/auth/error", url), 303);
}
