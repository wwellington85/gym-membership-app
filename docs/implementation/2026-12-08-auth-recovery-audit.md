# Signup and password recovery audit

Read-only inspection of the Club Supabase project confirmed that signup and email authentication are enabled, email confirmation is required, custom SMTP is configured, and the site URL and confirmation/recovery links target https://club.tbr.travel. Recovery email tokens expire after one hour. No auth policies, user accounts, member records, passwords, or email templates were changed; no real guest emails were sent during testing.

The specific reported incident cannot yet be attributed to a cause without the affected account and approximate time. The management log endpoint returned HTTP 410 and the database audit log had no recent events. Existing aggregate account records show completed signups, but cannot establish inbox delivery or explain the reported failure.

## Changes

- Signup success, unconfirmed-email login errors, and invalid-email-link screens now offer a public resend-confirmation flow using Supabase's rate-limited signup resend API.
- Forgot password stays on a clear check-email success screen instead of immediately returning to login. Email input is trimmed; success wording avoids revealing account existence.
- Current token-hash email links open an explicit confirmation form. Only its same-origin POST consumes the single-use token and establishes the session. This reduces accidental consumption by email scanners, a documented Supabase failure mode; it is a preventative fix rather than a proven explanation for the reported incident.
- Recovery callbacks default to the password form even when no destination was supplied. Old PKCE and legacy token callbacks remain compatible.
- Invalid callback query strings are no longer copied into error URLs.
- Password entry waits for session validation. An invalid legacy recovery fragment cannot silently fall back to an unrelated existing session. Successful password updates perform a full navigation to the established account/role routing flow.

## Validation

Regression tests cover both email/recovery callbacks, GET scanner safety, same-origin POST, external destination rejection, expired and missing tokens, old PKCE links, reset form submission and success instructions, session readiness/missing sessions, invalid legacy fragments, and signup resend. Full test suite, lint, TypeScript, and clean production build are required before release. Browser checks use an intentionally invalid token and never reset a guest password. Real inbox delivery and a complete successful password change remain unverified without a designated test account.

Reference: [Supabase email prefetching and confirmation guidance](https://supabase.com/docs/guides/auth/auth-email-templates#email-prefetching).
