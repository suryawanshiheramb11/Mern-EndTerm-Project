import { asyncHandler } from './asyncHandler.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { ACCESS_COOKIE } from '../utils/cookies.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { User } from '../models/User.js';
import { Resident } from '../models/Resident.js';
import { isPlanExpired } from '../services/billing.service.js';

const extractToken = (req) => {
  const bearer = req.headers.authorization;
  return req.cookies?.[ACCESS_COOKIE] ?? (bearer?.startsWith('Bearer ') ? bearer.slice(7) : undefined);
};

// While a temporary password is in force, only these calls work (so the person can change it).
const ALLOWED_WITH_TEMP_PASSWORD = [/^\/api\/auth\/(me|change-password|logout|refresh)$/];

const READ_ONLY = new Set(['GET', 'HEAD', 'OPTIONS']);
// An expired plan makes the workspace read-only; signing in and paying must keep working.
const OPEN_WHEN_EXPIRED = [/^\/api\/(auth|billing|webhooks)\//];

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) throw ApiError.unauthorized('Authentication required');

  const payload = verifyAccessToken(token);
  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Authentication required');
  if (user.status !== 'active') throw ApiError.forbidden(`Account is ${user.status}`);

  if (env.isProd && !env.ALLOW_DEMO_ACCOUNTS && user.email.endsWith('@stayos.demo')) throw ApiError.forbidden('Demo accounts are disabled on this server');

  // Tokens issued before the last password/email change carry an older version and are dead.
  if ((payload.v ?? 0) !== (user.tokenVersion ?? 0)) throw ApiError.unauthorized('Session expired');

  if (user.mustChangePassword && !ALLOWED_WITH_TEMP_PASSWORD.some((re) => re.test(req.baseUrl + req.path))) {
    const err = ApiError.forbidden('You must change your temporary password first');
    err.code = 'PASSWORD_CHANGE_REQUIRED';
    throw err;
  }

  // One login can be an owner (or warden...) and also a resident at someone else's property. With `X-Act-As: student` the
  // request runs as that resident: student permissions and student data scope only, so it can only ever narrow access.
  let effective = user;
  if (req.get('x-act-as') === 'student' && user.role !== 'student') {
    if (!(await Resident.exists({ userId: user._id }))) throw ApiError.forbidden('This account is not a resident anywhere');
    effective = new User(user.toObject());
    effective.isNew = false;
    effective.role = 'student';
    // The copy is for reading and for resident actions only; it must never write the changed role back.
    effective.save = async () => { throw ApiError.forbidden('Switch back to your main view to change account settings'); };
    if (/^\/api\/auth\//.test(req.baseUrl + req.path) && !/^\/api\/auth\/me$/.test(req.baseUrl + req.path)) throw ApiError.forbidden('Switch back to your main view to change account settings');
    req.actingAs = 'student';
    req.realUser = user;
  }

  if (!req.actingAs && !READ_ONLY.has(req.method) && !OPEN_WHEN_EXPIRED.some((re) => re.test(req.baseUrl + req.path)) && (await isPlanExpired(user))) {
    const err = new ApiError(402, 'Your free trial has ended. Subscribe to keep adding and changing data.');
    err.code = 'PLAN_EXPIRED';
    throw err;
  }

  req.user = effective;
  next();
});

export default authenticate;
