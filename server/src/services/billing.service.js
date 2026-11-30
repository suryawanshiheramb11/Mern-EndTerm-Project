import { env } from '../config/env.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import { Property } from '../models/Property.js';
import { Bed } from '../models/Bed.js';
import { ApiError } from '../utils/ApiError.js';

/*
 * Owner plan: TRIAL_DAYS free from sign-up, then PLAN_PRICE_PER_BED_RUPEES per bed per 30 days, paid through Razorpay
 * (see razorpay.service.js). Staff and students ride on their owner's plan; superadmin is never gated.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
export const PERIOD_DAYS = 30;

/** Beds the owner is billed for: every bed in their active properties that is not retired (at least one). */
export const billableBeds = async (ownerId) => {
  const properties = await Property.find({ owner: ownerId, isActive: true }).distinct('_id');
  return Math.max(1, await Bed.countDocuments({ property: { $in: properties }, status: { $ne: 'inactive' } }));
};

export const monthlyPaise = (beds) => beds * env.PLAN_PRICE_PER_BED_RUPEES * 100;

const view = (sub, beds) => {
  const now = new Date();
  const paid = sub.paidUntil && sub.paidUntil > now;
  const trialing = !paid && sub.trialEndsAt > now;
  const endsAt = paid ? sub.paidUntil : sub.trialEndsAt;
  return {
    status: paid ? 'active' : trialing ? 'trialing' : 'expired',
    trialEndsAt: sub.trialEndsAt,
    paidUntil: sub.paidUntil ?? null,
    accessUntil: new Date(Math.max(sub.trialEndsAt, sub.paidUntil ?? 0)),
    daysLeft: Math.max(0, Math.ceil((endsAt - now) / DAY_MS)),
    beds,
    pricePerBedPaise: env.PLAN_PRICE_PER_BED_RUPEES * 100,
    pricePerMonthPaise: monthlyPaise(beds),
  };
};

/** The owner's subscription, created on first use with the trial counted from their sign-up date. */
export const ensureSubscription = async (owner) =>
  Subscription.findOneAndUpdate(
    { owner: owner._id },
    { $setOnInsert: { owner: owner._id, trialEndsAt: new Date(new Date(owner.createdAt).getTime() + env.TRIAL_DAYS * DAY_MS) } },
    { upsert: true, new: true },
  );

export const getPlan = async (owner) => view(await ensureSubscription(owner), await billableBeds(owner._id));

/** Extends access by `days` from the later of now and the current paid-until. Idempotent per Razorpay payment id. */
export const addPaidDays = async (ownerId, { days, source, amountPaise = 0, paymentId, orderId, by, bedsCovered }) => {
  const owner = await User.findById(ownerId);
  if (!owner || owner.role !== 'owner') throw ApiError.notFound('Owner not found');
  const sub = await ensureSubscription(owner);
  const beds = await billableBeds(owner._id);
  if (paymentId && sub.payments.some((p) => p.razorpayPaymentId === paymentId)) return { plan: view(sub, beds), replayed: true };

  const from = sub.paidUntil && sub.paidUntil > new Date() ? sub.paidUntil : new Date();
  const paidUntil = new Date(from.getTime() + days * DAY_MS);
  const updated = await Subscription.findOneAndUpdate(
    { _id: sub._id, ...(paymentId && { 'payments.razorpayPaymentId': { $ne: paymentId } }) },
    { $set: { paidUntil, ...(bedsCovered && { bedsCovered }) }, $push: { payments: { source, days, amountPaise, razorpayPaymentId: paymentId, razorpayOrderId: orderId, by } } },
    { new: true },
  );
  if (!updated) return { plan: view(await Subscription.findById(sub._id), beds), replayed: true }; // lost a race with the same payment
  return { plan: view(updated, beds), replayed: false };
};

/** Which owner's plan covers this user's writes, or null when none applies (students, superadmin). */
export const planOwnerFor = async (user) => {
  if (user.role === 'owner') return user;
  if (['warden', 'maintenance', 'security'].includes(user.role)) {
    const property = await Property.findOne({ _id: { $in: user.propertyAccess.map((e) => e.property) } }).select('owner').lean();
    return property ? User.findById(property.owner) : null;
  }
  return null;
};

export const isPlanExpired = async (user) => {
  const owner = await planOwnerFor(user);
  if (!owner) return false;
  return (await getPlan(owner)).status === 'expired';
};

/**
 * Stops an owner on a paid plan from adding beds the plan was not paid for. Trials are unlimited, and a plan
 * with no recorded coverage (granted by the platform admin) is not capped. Called before beds are created
 * or brought back into use.
 */
export const assertBedCapacity = async (propertyId, adding = 1) => {
  const property = await Property.findById(propertyId, { owner: 1 }).lean();
  const sub = property && (await Subscription.findOne({ owner: property.owner }).lean());
  if (!sub?.bedsCovered || !(sub.paidUntil > new Date())) return;
  const properties = await Property.find({ owner: property.owner, isActive: true }).distinct('_id');
  const current = await Bed.countDocuments({ property: { $in: properties }, status: { $ne: 'inactive' } });
  if (current + adding > sub.bedsCovered) {
    const err = new ApiError(402, `Your plan covers ${sub.bedsCovered} bed${sub.bedsCovered === 1 ? '' : 's'} and you have ${current}. Renew your plan to include more beds.`);
    err.code = 'BEDS_OVER_PLAN';
    throw err;
  }
};
