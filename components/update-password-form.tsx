"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { safeReturnTo } from "@/lib/auth/return-to";

export function UpdatePasswordForm() {
  const supabase = useMemo(() => createClient(), []);

  const returnTo = useMemo(() => {
    if (typeof window === "undefined") return "";
    const v = new URLSearchParams(window.location.search).get("returnTo");
    return safeReturnTo(v);
  }, []);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const [ready, setReady] = useState(false);
  const [sessionMissing, setSessionMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const hash =
        typeof window !== "undefined"
          ? window.location.hash.replace(/^#/, "")
          : "";
      if (hash) {
        const hp = new URLSearchParams(hash);
        const accessToken = hp.get("access_token");
        const refreshToken = hp.get("refresh_token");

        if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) {
            if (!cancelled) {
              setSessionMissing(true);
              setError(
                "This password link has expired or already been used. Please request a new one.",
              );
            }
            return;
          }
          if (typeof window !== "undefined" && window.location.hash) {
            window.history.replaceState(
              null,
              "",
              `${window.location.pathname}${window.location.search}`,
            );
          }
        }
      }

      const { data, error } = await supabase.auth.getSession();
      if (cancelled) return;

      if (error) {
        const msg = String(error.message || "").toLowerCase();
        const isExpired =
          msg.includes("refresh_token_not_found") ||
          msg.includes("invalid refresh token") ||
          msg.includes("auth session missing");

        setSessionMissing(true);
        setError(
          isExpired
            ? "Your link is no longer valid. It may have expired or already been used."
            : error.message,
        );
        return;
      }

      if (!data.session) setSessionMissing(true);
      else setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [supabase]);

  const validate = () => {
    if (password.length < 8) return "Password must be at least 8 characters.";
    if (password !== confirm) return "Passwords do not match.";
    return null;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const v = validate();
    if (v) {
      setError(v);
      return;
    }

    if (!ready) return;
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      // Common case if invite/reset link already used/expired
      if (error.message.toLowerCase().includes("auth session missing")) {
        setSessionMissing(true);
        setError(
          "Your link is no longer valid. It may have expired or already been used.",
        );
        return;
      }
      setError(error.message);
      return;
    }

    window.location.assign(
      returnTo
        ? `/auth/post-login?returnTo=${encodeURIComponent(returnTo)}`
        : "/auth/post-login",
    );
  };

  if (sessionMissing) {
    return (
      <div className="rounded-lg border p-4">
        <h2 className="text-base font-semibold">
          Link expired or already used
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          For security, password links can only be used once and may expire.
          Please request a new invite or use “Forgot password” if your account
          already exists.
        </p>
        {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}

        <div className="mt-4 flex gap-2">
          <Link className="rounded border px-3 py-2 text-sm" href="/auth/login">
            Go to login
          </Link>
          <Link
            className="rounded border px-3 py-2 text-sm"
            href="/auth/forgot-password"
          >
            Forgot password
          </Link>
        </div>
      </div>
    );
  }

  if (!ready)
    return (
      <p role="status" className="p-4 text-sm">
        Checking your password link…
      </p>
    );

  return (
    <form onSubmit={onSubmit} className="rounded-lg border p-4">
      <h2 className="text-base font-semibold">Set your password</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Choose a new password to finish setting up your account.
      </p>

      <label className="mt-4 block text-sm">
        New password
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded border px-3 py-2"
          autoComplete="new-password"
          required
        />
      </label>

      <label className="mt-3 block text-sm">
        Confirm password
        <input
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="mt-1 w-full rounded border px-3 py-2"
          autoComplete="new-password"
          required
        />
      </label>

      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}

      <button
        type="submit"
        disabled={loading}
        className="mt-4 w-full rounded bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {loading ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
