"use client";
import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { signupErrorMessage } from "@/lib/auth/signup-error";

export function ResendConfirmationForm() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(
      new FormData(event.currentTarget).get("email") || "",
    ).trim();
    setBusy(true);
    setError("");
    try {
      const { error } = await createClient().auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
      });
      if (error) throw error;
      setSent(true);
    } catch (error) {
      setError(signupErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="oura-card mx-auto w-full max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Confirm your email</h1>
      {sent ? (
        <p role="status" className="text-sm">
          If your account needs confirmation, a new email is on its way. Check
          your inbox and spam folder, and use the newest email. Already
          confirmed? Sign in below.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Missing your signup email? We can send another confirmation link.
          </p>
          <label className="block text-sm" htmlFor="resend-email">
            Email
          </label>
          <input
            className="oura-input w-full p-3"
            id="resend-email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <button
            disabled={busy}
            className="w-full rounded bg-primary px-4 py-3 text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Sending…" : "Resend confirmation email"}
          </button>
        </form>
      )}
      <Link className="block text-sm underline" href="/auth/login">
        Sign in
      </Link>
      <Link className="block text-sm underline" href="/auth/forgot-password">
        Forgot your password?
      </Link>
    </section>
  );
}
