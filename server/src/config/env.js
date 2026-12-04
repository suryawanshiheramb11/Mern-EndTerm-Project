import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const REQUIRED = ['MONGO_URI', 'JWT_SECRET', 'COOKIE_SECRET', 'CLIENT_URL'];

const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}

const port = Number(process.env.PORT ?? 5001);
if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT: ${process.env.PORT}`);
}

const isProduction = process.env.NODE_ENV === 'production';
if (isProduction) {
  const weak = ['JWT_SECRET', 'COOKIE_SECRET'].filter(
    (key) => process.env[key].length < 32 || process.env[key].startsWith('change-me'),
  );
  if (weak.length) throw new Error(`Insecure production secrets (need 32+ random chars): ${weak.join(', ')}`);
  if (process.env.JWT_SECRET === process.env.COOKIE_SECRET) {
    throw new Error('JWT_SECRET and COOKIE_SECRET must differ');
  }
}

// Number of reverse-proxy hops in front of the API (load balancer, nginx...). Without it,
// req.ip is the proxy's address and every client shares one rate-limit bucket.
// On Vercel the platform's proxy is always in front of us, so trust one hop by default (otherwise everybody
// shares one address and one visitor can use up the rate limit for all).
const trustProxy = Number(process.env.TRUST_PROXY ?? (process.env.VERCEL ? 1 : 0));
if (!Number.isInteger(trustProxy) || trustProxy < 0) {
  throw new Error(`Invalid TRUST_PROXY: ${process.env.TRUST_PROXY}`);
}

// Hosts attachment URLs may point at (complaint photos). Entries are exact hostnames or
// '*.example.com' wildcards. Empty means no attachment URLs are accepted: opt in explicitly.
const attachmentHosts = (process.env.ATTACHMENT_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

export const env = Object.freeze({
  ATTACHMENT_ALLOWED_HOSTS: Object.freeze(attachmentHosts),
  TRUST_PROXY: trustProxy,
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: port,
  MONGO_URI: process.env.MONGO_URI,
  // Connections per app instance. Add instances (horizontal) rather than raising this much.
  MONGO_MAX_POOL: Number(process.env.MONGO_MAX_POOL ?? 20),
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES: process.env.JWT_EXPIRES ?? '15m',
  CLIENT_URL: process.env.CLIENT_URL,
  COOKIE_SECRET: process.env.COOKIE_SECRET,
  // CSRF double-submit is on in production unless explicitly disabled; elsewhere it is opt-in.
  CSRF_ENABLED: process.env.CSRF_ENABLED ? process.env.CSRF_ENABLED === 'true' : isProduction,
  // Email: with no SMTP_URL, messages are rendered as JSON and logged (dev/test).
  EMAIL_ENABLED: process.env.EMAIL_ENABLED !== 'false',
  EMAIL_FROM: process.env.EMAIL_FROM ?? 'StayOS <no-reply@stayos.local>',
  SMTP_URL: process.env.SMTP_URL,
  // Razorpay (test or live keys). Without both, online payment endpoints answer 503.
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
  // Platform operators: emails that become superadmin once the address is verified (Google sign-in, email link or code).
  SUPER_ADMIN_EMAILS: Object.freeze((process.env.SUPER_ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)),
  // Owner subscription: a free trial, then a monthly fee per bed paid through Razorpay.
  TRIAL_DAYS: Number(process.env.TRIAL_DAYS ?? 14),
  PLAN_PRICE_PER_BED_RUPEES: Number(process.env.PLAN_PRICE_PER_BED_RUPEES ?? 19),
  // StayOS commission on rent paid online through the gateway, as a percentage of the amount (kept on each payment).
  COMMISSION_PERCENT: Number(process.env.COMMISSION_PERCENT ?? 3),
  // The seeded *@stayos.demo accounts (shared, publicly documented passwords) are refused in production unless this is set.
  ALLOW_DEMO_ACCOUNTS: process.env.ALLOW_DEMO_ACCOUNTS === 'true',
  // Where messages from the public contact form are emailed.
  CONTACT_EMAIL: process.env.CONTACT_EMAIL ?? 'suryawanshiheramb11@gmail.com',
  // Google sign-in: the OAuth client id from Google Cloud Console. Without it, Google sign-in is off.
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  // Razorpay webhook secret (Dashboard > Webhooks). Without it the webhook endpoint answers 503.
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET,
  // One-time sign-in codes are emailed; in production that needs a real mail server (SMTP_URL).
  OTP_ENABLED: Boolean(process.env.SMTP_URL) || process.env.NODE_ENV !== 'production',
  ENABLE_CRON: process.env.ENABLE_CRON === 'true',
  // Shared secret for the hosted scheduler (Vercel Cron sends it as a Bearer token). Without it /api/cron/daily answers 503.
  CRON_SECRET: process.env.CRON_SECRET,
  isProd: process.env.NODE_ENV === 'production',
  isDev: (process.env.NODE_ENV ?? 'development') === 'development',
  isTest: process.env.NODE_ENV === 'test',
});

export default env;
