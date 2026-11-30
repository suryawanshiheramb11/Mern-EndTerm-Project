import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { JOBS, runJob } from '../jobs/index.js';
import { getUserPropertyIds } from '../services/propertyAccess.service.js';
import { logAudit } from '../services/audit.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { User } from '../models/User.js';
import { Property } from '../models/Property.js';
import { Resident } from '../models/Resident.js';
import { Subscription } from '../models/Subscription.js';
import { listContactMessages, markHandled } from '../services/contact.service.js';
import { addPaidDays, getPlan } from '../services/billing.service.js';

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const router = Router();

router.use(authenticate, authorize('owner'));

/*
 * Manual trigger for the daily jobs (demo and tests). Owner only, and always limited to the
 * properties that owner owns, so one tenant can never run a job across another's data.
 */
router.post(
  '/jobs/:name',
  validate({ params: z.object({ name: z.enum(Object.keys(JOBS)) }) }),
  asyncHandler(async (req, res) => {
    const propertyIds = await getUserPropertyIds(req.user);
    const result = await runJob(req.params.name, { propertyIds });
    await logAudit(req, { action: 'job.run', entityType: 'Job', entityId: req.user._id, meta: { job: req.params.name, result } });
    ApiResponse.send(res, { job: req.params.name, result }, 'Job completed');
  }),
);

/* ---------- Platform operator (superadmin only) ---------- */

const superOnly = (req, _res, next) => (req.user.role === 'superadmin' ? next() : next(ApiError.forbidden('Platform operators only')));
const ownerId = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id') });

router.get('/platform/overview', superOnly, asyncHandler(async (_req, res) => {
  const [owners, properties, residents, subs] = await Promise.all([
    User.countDocuments({ role: 'owner' }),
    Property.countDocuments({ isActive: true }),
    Resident.countDocuments({}),
    Subscription.find().lean(),
  ]);
  const now = new Date();
  const paying = subs.filter((s) => s.paidUntil > now).length;
  const trialing = subs.filter((s) => !(s.paidUntil > now) && s.trialEndsAt > now).length;
  const revenuePaise = subs.flatMap((s) => s.payments).filter((p) => p.source === 'razorpay').reduce((sum, p) => sum + p.amountPaise, 0);
  ApiResponse.send(res, { owners, properties, residents, paying, trialing, expired: Math.max(0, owners - paying - trialing), revenuePaise });
}));

router.get('/platform/owners', superOnly, asyncHandler(async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 80);
  const filter = { role: 'owner', ...(q && { $or: [{ name: new RegExp(escapeRegExp(q), 'i') }, { email: new RegExp(escapeRegExp(q), 'i') }] }) };
  const owners = await User.find(filter).sort({ createdAt: -1 }).limit(200);
  const ids = owners.map((o) => o._id);
  const [props, subs] = await Promise.all([
    Property.aggregate([{ $match: { owner: { $in: ids }, isActive: true } }, { $group: { _id: '$owner', properties: { $sum: 1 }, ids: { $push: '$_id' } } }]),
    Subscription.find({ owner: { $in: ids } }).lean(),
  ]);
  const residentCounts = await Resident.aggregate([{ $match: { property: { $in: props.flatMap((p) => p.ids) } } }, { $group: { _id: '$property', n: { $sum: 1 } } }]);
  const perProperty = new Map(residentCounts.map((r) => [String(r._id), r.n]));
  const propsByOwner = new Map(props.map((p) => [String(p._id), p]));
  const subByOwner = new Map(subs.map((s) => [String(s.owner), s]));
  const items = await Promise.all(owners.map(async (o) => {
    const p = propsByOwner.get(String(o._id));
    return {
      id: String(o._id),
      name: o.name,
      email: o.email,
      status: o.status,
      createdAt: o.createdAt,
      lastLoginAt: o.lastLoginAt ?? null,
      properties: p?.properties ?? 0,
      residents: (p?.ids ?? []).reduce((n, pid) => n + (perProperty.get(String(pid)) ?? 0), 0),
      plan: await getPlan(o),
      paidTotalPaise: (subByOwner.get(String(o._id))?.payments ?? []).reduce((n, x) => n + x.amountPaise, 0),
    };
  }));
  ApiResponse.send(res, { items });
}));

router.get('/platform/messages', superOnly, asyncHandler(async (_req, res) => {
  const items = (await listContactMessages()).map((m) => ({ id: String(m._id), name: m.name, email: m.email, phone: m.phone ?? null, topic: m.topic, message: m.message, handled: m.handled, createdAt: m.createdAt }));
  ApiResponse.send(res, { items });
}));

router.patch('/platform/messages/:id', superOnly, validate({ params: ownerId, body: z.object({ handled: z.boolean() }).strict() }), asyncHandler(async (req, res) => {
  const m = await markHandled(req.params.id, req.body.handled);
  if (!m) throw ApiError.notFound('Message not found');
  ApiResponse.send(res, { id: String(m._id), handled: m.handled });
}));

router.patch('/platform/owners/:id', superOnly, validate({ params: ownerId, body: z.object({ status: z.enum(['active', 'suspended']) }).strict() }), asyncHandler(async (req, res) => {
  const owner = await User.findOne({ _id: req.params.id, role: 'owner' });
  if (!owner) throw ApiError.notFound('Owner not found');
  const before = owner.status;
  owner.status = req.body.status;
  if (req.body.status === 'suspended') owner.tokenVersion = (owner.tokenVersion ?? 0) + 1;
  await owner.save();
  await logAudit(req, { action: 'platform.owner.status', entityType: 'User', entityId: owner._id, before: { status: before }, after: { status: owner.status } });
  ApiResponse.send(res, { id: String(owner._id), status: owner.status }, 'Owner updated');
}));

router.post('/platform/owners/:id/extend', superOnly, validate({ params: ownerId, body: z.object({ days: z.number().int().min(1).max(365) }).strict() }), asyncHandler(async (req, res) => {
  const { plan } = await addPaidDays(req.params.id, { days: req.body.days, source: 'granted', by: req.user._id });
  await logAudit(req, { action: 'platform.owner.extend', entityType: 'User', entityId: req.params.id, after: { days: req.body.days } });
  ApiResponse.send(res, { plan }, 'Access extended');
}));

export default router;
