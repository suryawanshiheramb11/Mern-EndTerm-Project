import { env } from '../config/env.js';
import { grantSatisfies } from '../config/permissions.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { Property } from '../models/Property.js';
import { Resident } from '../models/Resident.js';
import { Stay } from '../models/Stay.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { pageMeta, paginate } from '../utils/pagination.js';
import { generateToken, hashToken } from '../utils/tokens.js';
import { deliverToken } from './auth.service.js';
import { sendEmail } from './emailTransport.js';
import { notify } from './notification.service.js';
import { assertPropertyAccess, getUserPropertyIds } from './propertyAccess.service.js';
import { loadInScope } from './scope.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MAX_PENDING = 5;
const when = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

const present = (l) => {
  const o = l.toObject ? l.toObject() : l;
  return {
    id: String(o._id),
    type: o.type,
    status: o.status,
    fromAt: o.fromAt,
    toAt: o.toAt,
    reason: o.reason,
    destination: o.destination ?? null,
    contactPhone: o.contactPhone ?? null,
    decidedAt: o.decidedAt ?? null,
    decidedVia: o.decidedVia ?? null,
    decisionNote: o.decisionNote ?? null,
    outAt: o.outAt ?? null,
    inAt: o.inAt ?? null,
    createdAt: o.createdAt,
    property: String(o.property?._id ?? o.property),
    resident: o.resident?.fullName
      ? { id: String(o.resident._id), fullName: o.resident.fullName, phone: o.resident.phone, room: o.room ?? null }
      : String(o.resident),
  };
};

/** The owner plus every warden holding leaves.manage on the property: the people who may approve. */
const approversFor = async (propertyId) => {
  const property = await Property.findById(propertyId, { owner: 1, name: 1 }).lean();
  const wardens = await User.find({ status: 'active', role: 'warden', 'propertyAccess.property': propertyId }).lean();
  const granted = wardens.filter((u) => grantSatisfies(u.propertyAccess.find((e) => String(e.property) === String(propertyId))?.permissions ?? [], 'leaves.manage'));
  const owner = property ? await User.findById(property.owner).lean() : null;
  return { property, people: [owner, ...granted].filter((u) => u && u.status === 'active') };
};

const emailApprovers = async (leave, token, student, resident) => {
  const { property, people } = await approversFor(leave.property);
  const link = `${env.CLIENT_URL}/approve-leave?token=${token}`;
  const kind = leave.type === 'late_entry' ? 'late entry' : 'leave';
  const lines = [
    `${resident.fullName} has asked for ${kind} at ${property?.name ?? 'your property'}.`,
    '',
    leave.type === 'late_entry' ? `Expected back at: ${when(leave.toAt)}` : `Leaves: ${when(leave.fromAt)}\nBack by: ${when(leave.toAt)}`,
    `Reason: ${leave.reason}`,
    ...(leave.destination ? [`Going to: ${leave.destination}`] : []),
    ...(leave.contactPhone ? [`Contact: ${leave.contactPhone}`] : []),
    '',
    `Approve or reject here (no sign-in needed): ${link}`,
  ];
  deliverToken('leave approval link', student.email, token);
  await Promise.all(people.map(async (p) => {
    try {
      await sendEmail({ to: p.email, subject: `${resident.fullName} requests ${kind}`, text: lines.join('\n') });
    } catch (err) {
      logger.error('Leave approval email failed', err.message);
    }
  }));
};

/* ---------------- students ---------------- */

export const createLeave = async (user, input) => {
  const resident = await Resident.findOne({ userId: user._id });
  const stay = resident && (await Stay.findOne({ resident: resident._id, status: 'active' }));
  if (!stay) throw ApiError.conflict('Only residents with a bed can request leave or late entry');

  const now = Date.now();
  const { type, fromAt, toAt } = input;
  const field = (f, message) => ApiError.badRequest('Validation failed', [{ field: f, message }]);
  if (type === 'late_entry') {
    if (toAt.getTime() < now - HOUR) throw field('toAt', 'The expected arrival time has already passed');
    if (toAt.getTime() > now + 2 * DAY) throw field('toAt', 'Late entry can be requested up to 2 days ahead');
  } else {
    if (fromAt.getTime() < now - HOUR) throw field('fromAt', 'The leave cannot start in the past');
    if (toAt <= fromAt) throw field('toAt', 'The return must be after the departure');
    if (toAt - fromAt > 30 * DAY) throw field('toAt', 'Leave can be at most 30 days; speak to your warden for longer');
  }
  if ((await LeaveRequest.countDocuments({ resident: resident._id, status: 'pending' })) >= MAX_PENDING) {
    throw ApiError.conflict('You already have several requests waiting for approval');
  }

  const token = generateToken();
  const leave = await LeaveRequest.create({
    ...input,
    fromAt: type === 'late_entry' ? new Date() : fromAt,
    property: stay.property,
    resident: resident._id,
    student: user._id,
    approvalTokenHash: hashToken(token),
    approvalExpiresAt: new Date(toAt.getTime() + DAY),
  });

  await notify('leave_requested', { leave, residentName: resident.fullName });
  await emailApprovers(leave, token, user, resident);
  return present(leave);
};

export const listMine = async (user, paging) => {
  const residents = await Resident.find({ userId: user._id }).distinct('_id');
  const filter = { resident: { $in: residents } };
  const [items, total] = await Promise.all([
    LeaveRequest.find(filter).sort({ createdAt: -1 }).skip(paginate(paging).skip).limit(paging.limit),
    LeaveRequest.countDocuments(filter),
  ]);
  return { items: items.map(present), pagination: pageMeta(paging, total) };
};

export const cancelMine = async (user, id) => {
  const residents = await Resident.find({ userId: user._id }).distinct('_id');
  const leave = await LeaveRequest.findOneAndUpdate(
    { _id: id, resident: { $in: residents }, status: { $in: ['pending', 'approved'] } },
    { $set: { status: 'cancelled' }, $unset: { approvalTokenHash: 1 } },
    { new: true },
  );
  if (!leave) throw ApiError.conflict('This request can no longer be cancelled');
  return present(leave);
};

/* ---------------- staff ---------------- */

export const listForStaff = async (user, { propertyId, status, view, ...paging }) => {
  let property;
  if (propertyId) {
    await assertPropertyAccess(user, propertyId, { permission: 'leaves.view' });
    property = propertyId;
  } else {
    property = { $in: await getUserPropertyIds(user, { permission: 'leaves.view' }) };
  }
  const filter = {
    property,
    ...(status && { status }),
    ...(view === 'pending' && { status: 'pending' }),
    // The gate sees approved trips that have not finished, plus anyone currently out.
    ...(view === 'gate' && { status: { $in: ['approved', 'out'] }, toAt: { $gte: new Date(Date.now() - 2 * DAY) } }),
  };
  const sort = view === 'gate' ? { fromAt: 1 } : { createdAt: -1 };
  const [rows, total] = await Promise.all([
    LeaveRequest.find(filter).sort(sort).skip(paginate(paging).skip).limit(paging.limit).populate('resident', 'fullName phone'),
    LeaveRequest.countDocuments(filter),
  ]);
  const stays = await Stay.find({ resident: { $in: rows.map((r) => r.resident?._id) }, status: 'active' }).populate('room', 'number').populate('bed', 'label').lean();
  const spot = new Map(stays.map((s) => [String(s.resident), `${s.room?.number ?? ''}-${s.bed?.label ?? ''}`]));
  return { items: rows.map((r) => present({ ...r.toObject(), room: spot.get(String(r.resident?._id)) })), pagination: pageMeta(paging, total) };
};

const finishDecision = async (leave, residentUserId, decision) => {
  await notify('leave_decided', { leave, decision, studentId: residentUserId });
  return present(leave);
};

const decide = async (filter, { decision, note }, by, via) => {
  const status = decision === 'approve' ? 'approved' : 'rejected';
  // Atomic: only the first decision on a pending request wins.
  const leave = await LeaveRequest.findOneAndUpdate(
    filter,
    { $set: { status, decidedBy: by?._id, decidedVia: via, decidedAt: new Date(), ...(note && { decisionNote: note }) }, $unset: { approvalTokenHash: 1, approvalExpiresAt: 1 } },
    { new: true },
  );
  if (!leave) throw ApiError.conflict('This request has already been decided, cancelled or has expired');
  return finishDecision(leave, leave.student, decision);
};

export const decideInApp = async (user, id, body) => {
  await loadInScope(LeaveRequest, id, user, { label: 'Request', permission: 'leaves.manage' });
  return decide({ _id: id, status: 'pending' }, body, user, 'app');
};

/* ---- the emailed link (no sign-in; the unguessable single-use token is the credential) ---- */

const byToken = (token) => ({ approvalTokenHash: hashToken(token), status: 'pending', approvalExpiresAt: { $gt: new Date() } });

export const summaryByToken = async (token) => {
  const leave = await LeaveRequest.findOne(byToken(token)).populate('resident', 'fullName phone');
  if (!leave) throw ApiError.notFound('This approval link is invalid, already used or has expired');
  const property = await Property.findById(leave.property, { name: 1 }).lean();
  return { ...present(leave), propertyName: property?.name ?? null };
};

export const decideByToken = async (token, body) => decide(byToken(token), body, null, 'link');

/* ---- the gate ---- */

export const gate = async (user, id, action) => {
  const leave = await loadInScope(LeaveRequest, id, user, { label: 'Request', permission: 'leaves.view' });
  const now = new Date();
  // out: an approved leave leaves the building. in: a leave that is out, or an approved late entry, comes back.
  const from = action === 'out' ? { status: 'approved', type: 'leave' } : { $or: [{ status: 'out' }, { status: 'approved', type: 'late_entry' }] };
  const set = action === 'out' ? { status: 'out', outAt: now, gateBy: user._id } : { status: 'returned', inAt: now, gateBy: user._id };
  const updated = await LeaveRequest.findOneAndUpdate({ _id: leave._id, ...from }, { $set: set }, { new: true });
  if (!updated) throw ApiError.conflict(action === 'out' ? 'Only an approved leave can be marked as out' : 'This request is not waiting to come back in');
  return present(updated);
};
