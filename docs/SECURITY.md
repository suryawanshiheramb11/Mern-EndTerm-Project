# StayOS security review

Scope: the API (`server`), the web app (`client`), the payment flow (Razorpay), billing, and the deploy config.
Method: read the code path by path (sign-in, access control, payments, public pages, billing, jobs), ran `npm audit`, and wrote tests for each fix.

## Found and fixed

| # | Problem | Why it mattered | Fix |
|---|---|---|---|
| 1 | **Account pre-hijacking.** Someone could register your email first with a password they know. When you later signed in with Google or an emailed code, their password and sessions stayed alive. | They keep access to your account, and to your data. | When a mailbox is proved (Google, emailed code, reset link) on an account that was never verified, the old password is replaced and every session is revoked. |
| 2 | **Super-admin takeover.** Your email was promoted to super admin after a verification click or a plain password login. The same pre-registration trick could have handed an attacker the platform. | Full control of every owner and property. | Promotion now happens only when the person proves the mailbox and sets their own credentials: Google sign-in, emailed sign-in code, or a password reset. |
| 3 | **Fake gateway payments.** Staff could record a manual payment with method "razorpay" and any reference, passing it off as an online payment. | Forged proof of payment, and it would skip the commission record. | The manual payment API no longer accepts "razorpay"; only the signed-and-verified gateway flow can create one. |
| 4 | **Currency not checked** on gateway payments. | A payment in another currency with the same number could be accepted as rupees. | Orders and payments must both be INR. |
| 5 | **One shared rate-limit bucket in production.** Behind Vercel's proxy every visitor looked like the same address. | One person could lock everyone out of login, enquiries and the API. | The proxy is trusted by default on Vercel. |
| 6 | **Shared Wi-Fi lockouts.** The general limit counted by address, so a hostel's students shared one allowance. | Legitimate users got "too many requests". | Signed-in people are counted by account, not address. |
| 7 | **Demo accounts with a public password.** `admin@stayos.demo` (a super admin) used the password written in the repo docs. | Anyone who read the repo could be super admin on a database that had been seeded. | The demo super admin exists only with its own `DEMO_ADMIN_PASSWORD`. On production every `@stayos.demo` account is refused unless `ALLOW_DEMO_ACCOUNTS=true`. |
| 8 | **Paying for one bed, then adding many.** The plan is per bed but beds were counted only at payment time. | Free beds until the plan ended. | A paid plan records the beds it covered; adding more needs a renewal (trials are not capped). |
| 9 | **Emails written to production logs** when no mail server was configured, including reset, sign-in and approval links. | Anyone with log access could take over accounts. | Never logged in production. |
| 10 | **Unthrottled payment-order creation** for students and owners. | Could be used to spam the payment gateway. | Per-account payment limiter on every order and verify endpoint. |
| 11 | Contact form subject could carry line breaks. | Mail header injection. | Line breaks removed. |
| 12 | JSON bodies of up to 1 MB accepted. | Needlessly large for an API this size; part of the Zod advisory below. | Limit lowered to 200 KB. |
| 13 | Client dependency `follow-redirects` (high). | Credential leak on redirects. | `npm audit fix`; the client now reports 0 vulnerabilities. |

## Checked and found sound

- Passwords are hashed with bcrypt (12 rounds); sign-in takes the same time for unknown emails; accounts lock after repeated failures.
- Access tokens are short-lived; refresh tokens rotate and a replayed one revokes every session.
- Cookies are `HttpOnly`, `SameSite=Lax`, `Secure` in production; CSRF double-submit protection is on in production; CORS allows only the app's own origin.
- Every record is scoped by property and role on the server; guessing another property's id returns "not found". Students see only their own records.
- Gateway payments: the amount, the charge and the "captured" state are taken from Razorpay, not from the browser; the signature is checked in constant time; webhooks are signed and idempotent; the same payment cannot be recorded twice.
- Input is validated with strict schemas; MongoDB operators in input are dropped; searches escape regular expressions; CSV exports neutralise spreadsheet formulas.
- Public pages (enquiry, contact, leave approval link) are rate-limited, show only what an owner published, use unguessable single-use or random identifiers, and have a honeypot against bots.
- Invoices and PDFs are produced only for people allowed to see the payment.

## Known and accepted, with reasons

- **Zod advisory (high): memory use on oversized collections.** The fix is a major version (Zod 4) that changes many schemas. Mitigated by the 200 KB body limit and size caps on arrays. Plan the upgrade.
- **Account lockout can be triggered by others.** Ten wrong passwords lock an account for 15 minutes, so someone could repeatedly lock a known email. The alternative is no brute-force protection; the per-address limit also applies.
- **Registration reveals whether an email is registered.** Common and needed for a clear message. Password reset and sign-in codes do not reveal it.
- **No second factor for the super admin.** Use Google sign-in with 2-step verification turned on for that Google account.
- **Commission payouts** are not automated (see the terms): all gateway money lands in one Razorpay account. Reconcile `platformFeePaise` before paying owners.
- **Demo mode** (`ALLOW_DEMO_ACCOUNTS=true`) deliberately weakens a server. Use it for a demo only.

## Before you go live: checklist

- `JWT_SECRET` and `COOKIE_SECRET`: different, random, 32+ characters (the server refuses weaker ones in production).
- `SUPER_ADMIN_EMAILS`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` set; the Razorpay webhook points at `/api/webhooks/razorpay`.
- `SMTP_URL` set so reset links and approval emails are actually sent.
- `GOOGLE_CLIENT_ID` set (optional) and your site added to its authorised origins.
- Do not seed the production database. Run `npm run db:sync-indexes` once after deploying.
- Atlas: IP access list narrowed, a database user with only the needed rights, backups on (M10 or above).
- Turn on 2-step verification for the Google, Vercel, GitHub, Razorpay and Atlas accounts.
