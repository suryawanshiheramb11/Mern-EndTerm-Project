import { env } from '../config/env.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import { Property } from '../models/Property.js';
import { ApiError } from '../utils/ApiError.js';

/*
 * Owner plan: TRIAL_DAYS free from sign-up, then PLAN_PRICE_RUPEES per 30 days, paid through Razorpay
 * (see razorpay.service.js). Staff and students ride on their owner's plan; superadmin is never gated.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
export const PERIOD_DAYS = 30;

const view = (sub) => {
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
    pricePerMonthPaise: env.PLAN_PRICE_RUPEES * 100,
  };
};

/** The owner's subscription, created on first use with the trial counted from their sign-up date. */
export const ensureSubscription = async (owner) =>
  Subscription.findOneAndUpdate(
    { owner: owner._id },
    { $setOnInsert: { owner: owner._id, trialEndsAt: new Date(new Date(owner.createdAt).getTime() + env.TRIAL_DAYS * DAY_MS) } },
    { upsert: true, new: true },
  );

export const getPlan = async (owner) => view(await ensureSubscription(owner));

/** Extends access by `days` from the later of now and the current paid-until. Idempotent per Razorpay payment id. */
export const addPaidDays = async (ownerId, { days, source, amountPaise = 0, paymentId, orderId, by }) => {
  const owner = await User.findById(ownerId);
  if (!owner || owner.role !== 'owner') throw ApiError.notFound('Owner not found');
  const sub = await ensureSubscription(owner);
  if (paymentId && sub.payments.some((p) => p.razorpayPaymentId === paymentId)) return { plan: view(sub), replayed: true };

  const from = sub.paidUntil && sub.paidUntil > new Date() ? sub.paidUntil : new Date();
  const paidUntil = new Date(from.getTime() + days * DAY_MS);
  const updated = await Subscription.findOneAndUpdate(
    { _id: sub._id, ...(paymentId && { 'payments.razorpayPaymentId': { $ne: paymentId } }) },
    { $set: { paidUntil }, $push: { payments: { source, days, amountPaise, razorpayPaymentId: paymentId, razorpayOrderId: orderId, by } } },
    { new: true },
  );
  if (!updated) return { plan: view(await Subscription.findById(sub._id)), replayed: true }; // lost a race with the same payment
  return { plan: view(updated), replayed: false };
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
