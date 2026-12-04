import { Resident } from '../models/Resident.js';
import { Property } from '../models/Property.js';
import { sendEmail } from './emailTransport.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { Stay } from '../models/Stay.js';
import { User } from '../models/User.js';
import { PERMISSIONS } from '../config/permissions.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/regex.js';
import { toDotPaths } from '../utils/objects.js';
import { pageMeta, paginate } from '../utils/pagination.js';
import { generateTempPassword, generateToken, hashToken } from '../utils/tokens.js';
import { assertPropertyAccess, getUserPropertyIds } from './propertyAccess.service.js';
import { loadInScope } from './scope.js';
import { deliverToken, revokeSessionsFor, setTemporaryPassword } from './auth.service.js';
import { writeAudit } from './audit.service.js';
import { studentResidentIds } from './scope.js';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CASE_INSENSITIVE = { locale: 'en', strength: 2 };

export const createResident = async (user, { propertyId, ...input }) => {
  await assertPropertyAccess(user, propertyId, { permission: PERMISSIONS.RESIDENTS_WRITE });
  const resident = await Resident.create({ ...input, property: propertyId, createdBy: user._id });
  return resident.toObject();
};

export const listResidents = async (user, { propertyId, status, q, ...paging }) => {
  const permission = PERMISSIONS.RESIDENTS_VIEW;
  let propertyScope;
  if (propertyId) {
    await assertPropertyAccess(user, propertyId, { permission });
    propertyScope = propertyId;
  } else {
    propertyScope = { $in: await getUserPropertyIds(user, { permission }) };
  }

  const filter = { property: propertyScope };
  if (status) filter.status = status;
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ fullName: rx }, { phone: rx }, { email: rx }];
  }

  const [items, total] = await Promise.all([
    Resident.find(filter).collation(CASE_INSENSITIVE).sort({ fullName: 1 }).skip(paginate(paging).skip).limit(paging.limit).lean(),
    Resident.countDocuments(filter),
  ]);

  const stays = await Stay.find({ resident: { $in: items.map((r) => r._id) }, status: 'active' })
    .populate('bed', 'label')
    .populate('room', 'number')
    .lean();
  const current = new Map(stays.map((s) => [String(s.resident), s]));

  return {
    items: items.map((resident) => {
      const stay = current.get(String(resident._id));
      return {
        resident,
        currentStay: stay && {
          id: String(stay._id),
          bedLabel: stay.bed?.label,
          roomNumber: stay.room?.number,
          isReservation: Boolean(stay.reservationTimer),
        },
      };
    }),
    pagination: pageMeta(paging, total),
  };
};

export const getResident = async (user, id) =>
  (await loadInScope(Resident, id, user, { label: 'Resident', permission: PERMISSIONS.RESIDENTS_VIEW })).toObject();

export const updateResident = async (user, id, patch) => {
  const resident = await loadInScope(Resident, id, user, { label: 'Resident', permission: PERMISSIONS.RESIDENTS_WRITE });

  if (patch.status === 'former' && (await Stay.exists({ resident: resident._id, status: 'active' }))) {
    throw ApiError.conflict('Resident has an active stay');
  }
  return Resident.findByIdAndUpdate(resident._id, { $set: toDotPaths(patch) }, { new: true, runValidators: true }).lean();
};

/*
 * One person can hold several roles: an owner or warden can also live as a resident at another property, and a
 * student can live at two. So an email that already has an account is not an error: the resident record is linked to
 * that account instead. The account must be one we know belongs to the mailbox owner (verified, or a student invite),
 * otherwise anyone could register someone else's email and read that person's resident data.
 */
const linkableAccount = async (email, resident) => {
  const existing = await User.findOne({ email }, { role: 1, status: 1, emailVerified: 1, name: 1, email: 1 }).lean();
  if (!existing) return null;
  // Two records at one property would share one login, so one resident could read the other's rent and complaints.
  if (resident && (await Resident.exists({ userId: existing._id, property: resident.property, _id: { $ne: resident._id } }))) {
    throw ApiError.conflict('This email already belongs to another resident at this property');
  }
  if (existing.status === 'suspended') throw ApiError.conflict('This email belongs to a suspended account');
  if (existing.role !== 'student' && !existing.emailVerified) {
    throw ApiError.conflict('This email already has a StayOS account that has not verified its email yet. Ask them to verify it first, then add them again.');
  }
  return existing;
};

// Throws before anything is written, so check-in can validate an invite up front.
export const assertInvitable = async (resident) => {
  if (!resident.email) throw ApiError.badRequest('Resident needs an email address to be invited');
  if (resident.userId) throw ApiError.conflict('Resident has already been invited');
  await linkableAccount(resident.email, resident);
};

const notifyLinked = async (account, resident) => {
  try {
    const property = await Property.findById(resident.property, { name: 1 }).lean();
    await sendEmail({
      to: account.email,
      subject: `You were added as a resident at ${property?.name ?? 'a property'}`,
      text: `${property?.name ?? 'A property'} added you as a resident on StayOS.\n\nSign in with your usual account and use "Resident view" at the top of the page to see your rent, receipts and complaints for that stay.\n\n${env.CLIENT_URL}/login`,
    });
  } catch (err) {
    logger.error('Resident link email failed', err.message);
  }
};

// Links a resident to an account that already exists. No new login, and the account's password is never touched.
const linkResident = async (resident, account) => {
  const linked = await Resident.findOneAndUpdate({ _id: resident._id, userId: { $exists: false } }, { userId: account._id }, { new: true }).lean();
  if (!linked) throw ApiError.conflict('Resident has already been invited');
  await notifyLinked(account, resident);
  return { resident: linked, user: account, token: null, linked: true };
};

/**
 * Creates the student's login in 'invited' state and links it to the resident. The invitee sets a
 * password with the one-time token (POST /api/auth/reset-password), which also activates them.
 */
export const inviteResident = async (resident) => {
  await assertInvitable(resident);
  const existing = await linkableAccount(resident.email, resident);
  if (existing) return linkResident(resident, await User.findById(existing._id));

  const token = generateToken();
  const account = new User({
    name: resident.fullName,
    email: resident.email,
    role: 'student',
    status: 'invited',
    passwordResetToken: hashToken(token),
    passwordResetExpires: new Date(Date.now() + INVITE_TTL_MS),
  });
  account.password = generateToken(24); // unusable placeholder; replaced when the invite is accepted

  try {
    await account.save();
  } catch (err) {
    if (err?.code === 11000) return linkResident(resident, await User.findOne({ email: resident.email }));
    throw err;
  }

  const linked = await Resident.findOneAndUpdate(
    { _id: resident._id, userId: { $exists: false } },
    { userId: account._id },
    { new: true },
  ).lean();
  if (!linked) {
    await User.deleteOne({ _id: account._id });
    throw ApiError.conflict('Resident has already been invited');
  }

  await deliverToken('student invite', account.email, token);
  return { resident: linked, user: account, token };
};

export const inviteResidentById = async (user, id) => {
  const resident = await loadInScope(Resident, id, user, { label: 'Resident', permission: PERMISSIONS.RESIDENTS_WRITE });
  return inviteResident(resident);
};

/**
 * Gives the resident a login with a password the owner/warden hands over (generated unless one is
 * supplied). Creates the student account if there is none, otherwise resets its password. The
 * student must change it at first sign-in. The password is returned once and never stored in clear.
 */
export const setResidentCredentials = async (actor, id, { email, password } = {}) => {
  const resident = await loadInScope(Resident, id, actor, { label: 'Resident', permission: PERMISSIONS.RESIDENTS_WRITE });
  const temporary = password ?? generateTempPassword();
  let account = resident.userId ? await User.findById(resident.userId) : null;
  let created = false;

  if (!account) {
    const address = email ?? resident.email;
    if (!address) throw ApiError.badRequest('Give an email address for the login', [{ field: 'email', message: 'Required' }]);
    const existing = await linkableAccount(address, resident);
    if (existing) {
      // They already sign in to StayOS with their own password; give them access to this stay instead of a new login.
      const linked = await Resident.findOneAndUpdate({ _id: resident._id, userId: { $exists: false } }, { userId: existing._id, email: address }, { new: true }).lean();
      if (!linked) throw ApiError.conflict('This resident already has a login');
      await notifyLinked(existing, resident);
      await writeAudit({ user: actor, action: 'student.account.link', entityType: 'User', entityId: existing._id, property: resident.property, after: { email: address } });
      return { resident: linked, user: await User.findById(existing._id), temporaryPassword: null, created: false, linked: true };
    }
    account = new User({ name: resident.fullName, email: address, role: 'student' });
    account.password = temporary;
    try {
      await account.save();
    } catch (err) {
      if (err?.code === 11000) throw ApiError.conflict('A user with this email already exists');
      throw err;
    }
    const linked = await Resident.findOneAndUpdate({ _id: resident._id, userId: { $exists: false } }, { userId: account._id, email: address }, { new: true });
    if (!linked) {
      await User.deleteOne({ _id: account._id });
      throw ApiError.conflict('This resident already has a login');
    }
    created = true;
  } else if (account.role !== 'student') {
    throw ApiError.conflict('This resident signs in with their own owner or staff account, so StayOS cannot set a password for them. They can use "Forgot password" on the sign-in page.');
  }

  await setTemporaryPassword(account, temporary);
  await writeAudit({
    user: actor, action: created ? 'student.credentials.create' : 'student.password.reset', entityType: 'User', entityId: account._id,
    property: resident.property, after: { email: account.email, mustChangePassword: true },
  });
  return { resident: (await Resident.findById(resident._id).lean()), user: account, temporaryPassword: temporary, created };
};

/** Changes the email a student signs in with (and the resident's contact email). Signs them out everywhere. */
export const changeResidentEmail = async (actor, id, { email }) => {
  const resident = await loadInScope(Resident, id, actor, { label: 'Resident', permission: PERMISSIONS.RESIDENTS_WRITE });
  if (resident.email === email && (!resident.userId || (await User.exists({ _id: resident.userId, email })))) return { resident: resident.toObject(), user: null };

  // The address already belongs to someone with a StayOS account (an owner who also lives here, say): point this stay
  // at that account instead of refusing. Their password is untouched.
  const holder = await User.findOne({ email, _id: { $ne: resident.userId } }, { _id: 1, role: 1 }).lean();
  if (holder?.role === 'student') throw ApiError.conflict('A user with this email already exists');
  if (holder) {
    const target = await linkableAccount(email, resident);
    const previous = resident.userId;
    const relinked = await Resident.findByIdAndUpdate(resident._id, { $set: { email, userId: target._id } }, { new: true }).lean();
    // The placeholder login this resident had is dropped when nothing else uses it and it was never signed in to.
    if (previous) {
      const old = await User.findById(previous);
      if (old?.role === 'student' && !old.lastLoginAt && !(await Resident.exists({ userId: previous }))) {
        await revokeSessionsFor(previous);
        await User.deleteOne({ _id: previous });
      }
    }
    await notifyLinked(target, resident);
    await writeAudit({ user: actor, action: 'student.account.link', entityType: 'Resident', entityId: resident._id, property: resident.property, before: { email: resident.email }, after: { email } });
    return { resident: relinked, user: await User.findById(target._id), linked: true };
  }

  const before = resident.email;
  let account = null;
  if (resident.userId) {
    account = await User.findById(resident.userId);
    if (account && account.role === 'student') {
      account.email = email;
      account.emailVerified = false;
      account.passwordChangedAt = new Date();
      account.tokenVersion = (account.tokenVersion ?? 0) + 1;
      try {
        await account.save();
      } catch (err) {
        if (err?.code === 11000) throw ApiError.conflict('A user with this email already exists');
        throw err;
      }
      await revokeSessionsFor(account._id);
    }
  }
  const updated = await Resident.findByIdAndUpdate(resident._id, { $set: { email } }, { new: true }).lean();
  await writeAudit({ user: actor, action: 'student.email.change', entityType: 'Resident', entityId: resident._id, property: resident.property, before: { email: before }, after: { email } });
  return { resident: updated, user: account };
};

/** A student editing their own details (emergency contact, guardian, medical). */
export const updateOwnDetails = async (user, patch) => {
  const [residentId] = await studentResidentIds(user);
  if (!residentId) throw ApiError.notFound('No resident profile is linked to this account');
  return Resident.findByIdAndUpdate(residentId, { $set: toDotPaths(patch) }, { new: true, runValidators: true }).lean();
};
