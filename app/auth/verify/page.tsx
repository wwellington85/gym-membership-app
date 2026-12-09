import Link from "next/link";
import { safeReturnTo } from "@/lib/auth/return-to";

export const dynamic = "force-dynamic";
export const metadata = {
  referrer: "strict-origin",
  robots: { index: false, follow: false },
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>;
}) {
  const params = await searchParams;
  const recovery = params.type === "recovery";
  const valid =
    params.token_hash &&
    ["email", "signup", "recovery", "invite"].includes(params.type || "");
  const next =
    safeReturnTo(params.next) ||
    (recovery ? "/auth/update-password" : "/auth/post-login");
  return (
    <section className="oura-card mx-auto w-full max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-semibold">
        {recovery ? "Reset your password" : "Confirm your email"}
      </h1>
      <p className="text-sm text-muted-foreground">
        {valid
          ? recovery
            ? "Continue to choose a new password for your Travellers Club account."
            : "Continue to confirm your email and sign in to Travellers Club."
          : "This link is incomplete. Please request a new email."}
      </p>
      {valid && (
        <form action="/auth/confirm" method="post">
          <input type="hidden" name="token_hash" value={params.token_hash} />
          <input type="hidden" name="type" value={params.type} />
          <input type="hidden" name="next" value={next} />
          <button
            className="w-full rounded bg-primary px-4 py-3 font-medium text-primary-foreground"
            type="submit"
          >
            {recovery ? "Continue to reset password" : "Confirm and continue"}
          </button>
        </form>
      )}
      <Link
        className="block text-sm underline"
        href={recovery ? "/auth/forgot-password" : "/auth/resend-confirmation"}
      >
        Request a new email
      </Link>
    </section>
  );
}
