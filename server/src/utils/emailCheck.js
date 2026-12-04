import { promises as dns } from 'node:dns';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';
import { logger } from './logger.js';

// Throwaway-inbox providers: nobody can be reached there later, so they are refused at sign-up and on forms.
const DISPOSABLE = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', '10minutemail.com', 'tempmail.com', 'temp-mail.org', 'yopmail.com',
  'trashmail.com', 'getnada.com', 'throwawaymail.com', 'sharklasers.com', 'dispostable.com', 'maildrop.cc', 'fakeinbox.com',
  'mintemail.com', 'mohmal.com', 'emailondeck.com', 'moakt.com', 'tempinbox.com', 'burnermail.io',
]);

const LOOKUP_MS = 3000;
const withTimeout = (promise) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), LOOKUP_MS))]);
const cache = new Map(); // domain -> { ok, at }; instances are short-lived, so a plain Map is enough
const TTL_MS = 60 * 60 * 1000;

// A domain takes mail when it publishes an MX record (a lone "0 ." MX means "no mail"), or, per RFC 5321, an A/AAAA record.
const domainAcceptsMail = async (domain) => {
  try {
    const mx = await withTimeout(dns.resolveMx(domain));
    return mx.some((r) => r.exchange && r.exchange !== '.');
  } catch (err) {
    if (err.code !== 'ENODATA' && err.code !== 'ENOTFOUND') throw err;
  }
  try {
    const addrs = await withTimeout(dns.resolve4(domain));
    return addrs.length > 0;
  } catch (err) {
    if (err.code === 'ENODATA' || err.code === 'ENOTFOUND') return false;
    throw err;
  }
};

/**
 * Refuses disposable domains and domains that cannot receive mail (typos like gmial.com). It cannot prove a
 * particular mailbox exists: only the verification link or sign-in code, sent to the address, proves that.
 * A DNS outage lets the address through rather than blocking real people.
 */
export const assertDeliverableEmail = async (email) => {
  if (env.isTest) return;
  const domain = String(email).split('@').pop().toLowerCase();
  if (DISPOSABLE.has(domain)) throw ApiError.badRequest('Please use a permanent email address, not a temporary inbox.');
  const hit = cache.get(domain);
  if (hit && Date.now() - hit.at < TTL_MS) {
    if (!hit.ok) throw ApiError.badRequest(`We can't send email to @${domain}. Check the spelling of your email.`);
    return;
  }
  let ok;
  try {
    ok = await domainAcceptsMail(domain);
  } catch (err) {
    logger.warn(`Email domain check skipped for ${domain}: ${err.code ?? err.message}`);
    return;
  }
  cache.set(domain, { ok, at: Date.now() });
  if (!ok) throw ApiError.badRequest(`We can't send email to @${domain}. Check the spelling of your email.`);
};
