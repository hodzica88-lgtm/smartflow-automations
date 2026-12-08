# Supabase recovery links for Varnito

The web application already implements the recovery exchange endpoint at
`/auth/recovery` and the password form at `/reset-password`.
The reset form calls `supabase.auth.updateUser({ password })` only after a recovery session exists.

## Required Supabase Dashboard configuration

In the **actual Varnito Supabase project**, open
**Authentication → Email Templates → Reset Password** and set the recovery
link to a token-hash link that points to Varnito's existing callback:

```html
<a href="{{ .SiteURL }}/auth/recovery?token_hash={{ .TokenHash }}&type=recovery">
  Passwort zurücksetzen / Reset password
</a>
```

Check **Authentication → URL Configuration**:
- **Site URL** must be a Varnito website origin that serves `/auth/recovery`,
  e.g. `https://varnito.de` (without a trailing slash).
- Add **both** `https://varnito.de/auth/recovery` and
  `https://varnito.com/auth/recovery` as allowed redirect URLs for
  recovery requests initiated from either market.
- Keep existing registered callback URLs used by signup/login.

Do **not** enter credentials or tokens into this documentation or Git.

### Why use a token-hash recovery link?

A default Supabase Dashboard-issued link may redirect to the project's Site URL
(root homepage). The website homepage is **not** the recovery session exchange
route. The explicit token-hash link sends the browser to the route that calls
`verifyOtp({ token_hash, type: "recovery" })`, sets the recovery session, and
then shows the new-password form. This avoids dependence on a PKCE verifier
cookie created on the original device, so the link may be opened on a different
device.

`{{ .SiteURL }}` is a single configured canonical Varnito domain.
The DE and US websites share the Supabase project; market-specific redirects
from application-initiated password resets should remain allow-listed.
The built-in `/forgot-password` page still calls `resetPasswordForEmail`
with `redirectTo: /auth/recovery`.

**Important:** "Send magic link" in the Supabase Dashboard is a *sign-in* link,
not a password reset. Use "Send password recovery" or the Varnito
`/forgot-password` form when a new password must be set.

## Verification

1. Request exactly one recovery email for a controlled test account.
2. Open it in a fresh browser session.
3. Confirm it opens Varnito's **new password** form, rather than the homepage.
4. Save a new password and verify login on Varnito.
5. Check on a separate iPhone that the same password signs in.

Do not mark this setup complete until the Supabase Dashboard email template and
URL Configuration are saved and the end-to-end reset is tested.
