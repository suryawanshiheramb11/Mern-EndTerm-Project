import { assertDeliverableEmail } from '../utils/emailCheck.js';
import { PERMISSIONS } from '../config/permissions.js';
import { Bed } from '../models/Bed.js';
import { Enquiry } from '../models/Enquiry.js';
import { Property } from '../models/Property.js';
import { Room } from '../models/Room.js';
import { ApiError } from '../utils/ApiError.js';
import { pageMeta, paginate } from '../utils/pagination.js';
import { notify } from './notification.service.js';
import { assertPropertyAccess, getUserPropertyIds } from './propertyAccess.service.js';
import { createResident } from './resident.service.js';
import { loadInScope } from './scope.js';

const DAY = 24 * 60 * 60 * 1000;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const phoneKey = (phone) => phone.replace(/\D/g, '').slice(-10);

const present = (e) => {
  const o = e.toObject ? e.toObject() : e;
  return {
    id: String(o._id),
    property: String(o.property),
    name: o.name,
    phone: o.phone,
    email: o.email ?? null,
    interest: o.interest,
    moveInDate: o.moveInDate ?? null,
    budgetPaise: o.budgetPaise ?? null,
    message: o.message ?? null,
    source: o.source,
    status: o.status,
    followUpAt: o.followUpAt ?? null,
    lostReason: o.lostReason ?? null,
    resident: o.resident ? String(o.resident) : null,
    askedAgainCount: o.askedAgainCount,
    lastAskedAt: o.lastAskedAt,
    createdAt: o.createdAt,
    notes: (o.notes ?? []).map((n) => ({ text: n.text, byName: n.byName ?? null, at: n.at })),
  };
};

/* ---------------- the public page ---------------- */

const listed = async (propertyId) => {
  const property = await Property.findOne({ _id: propertyId, isActive: true, 'listing.enabled': true }).lean();
  if (!property) throw ApiError.notFound('This page is not available');
  return property;
};

/** What a visitor may see about a property that turned its enquiry page on. Nothing about residents. */
export const publicListing = async (propertyId) => {
  const property = await listed(propertyId);
  const [rooms, availableBeds] = await Promise.all([
    Room.find({ property: property._id, status: { $ne: 'inactive' } }, { defaultMonthlyRent: 1 }).lean(),
    Bed.countDocuments({ property: property._id, status: 'available' }),
  ]);
  const rents = rooms.map((r) => r.defaultMonthlyRent).filter(Boolean);
  return {
    id: String(property._id),
    name: property.name,
    type: property.type,
    address: { line1: property.address.line1, city: property.address.city, state: property.address.state, pincode: property.address.pincode },
    about: property.listing.about ?? null,
    facilities: property.facilities ?? [],
    contact: { name: property.contact?.name ?? null, phone: property.contact?.phone ?? null },
    rentFromPaise: rents.length ? Math.min(...rents) : null,
    rentToPaise: rents.length ? Math.max(...rents) : null,
    availableBeds,
  };
};

const create = async (property, input, { source, createdBy } = {}) => {
  const { budgetRupees, ...rest } = input;
  delete rest.website; // honeypot
  const key = phoneKey(rest.phone);
  // The same person asking again within a week updates their lead instead of piling up duplicates.
  const open = await Enquiry.findOne({ property, phoneKey: key, status: { $in: ['new', 'contacted', 'visit_scheduled'] }, createdAt: { $gte: new Date(Date.now() - 7 * DAY) } });
  if (open) {
    open.askedAgainCount += 1;
    open.lastAskedAt = new Date();
    if (rest.message) open.notes.push({ text: `Asked again: ${rest.message}`.slice(0, 500), byName: rest.name });
    await open.save();
    return { enquiry: open, repeat: true };
  }
  const enquiry = await Enquiry.create({
    ...rest, property, phoneKey: key, source, createdBy,
    ...(budgetRupees !== undefined && { budgetPaise: Math.round(budgetRupees * 100) }),
  });
  await notify('enquiry_new', { enquiry });
  return { enquiry, repeat: false };
};

export const submitPublic = async (propertyId, input) => {
  await assertDeliverableEmail(input.email);
  const property = await listed(propertyId);
  await create(property._id, input, { source: 'website' });
};

/* ---------------- staff ---------------- */

export const addEnquiry = async (user, { propertyId, source = 'walk_in', ...input }) => {
  await assertPropertyAccess(user, propertyId, { permission: PERMISSIONS.RESIDENTS_WRITE });
  const { enquiry, repeat } = await create(propertyId, input, { source, createdBy: user._id });
  return { enquiry: present(enquiry), repeat };
};

export const listEnquiries = async (user, { propertyId, status, q, due, ...paging }) => {
  let property;
  if (propertyId) {
    await assertPropertyAccess(user, propertyId, { permission: PERMISSIONS.RESIDENTS_VIEW });
    property = propertyId;
  } else {
    property = { $in: await getUserPropertyIds(user, { permission: PERMISSIONS.RESIDENTS_VIEW }) };
  }
  const search = q && { $or: ['name', 'phone', 'email'].map((f) => ({ [f]: new RegExp(escape(q), 'i') })) };
  const base = { property, ...search };
  const filter = { ...base, ...(status && { status }), ...(due && { followUpAt: { $lte: new Date() }, status: { $in: ['new', 'contacted', 'visit_scheduled'] } }) };

  const [items, total, counts] = await Promise.all([
    Enquiry.find(filter).sort({ createdAt: -1 }).skip(paginate(paging).skip).limit(paging.limit),
    Enquiry.countDocuments(filter),
    Enquiry.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  return { items: items.map(present), counts: byStatus, pagination: pageMeta(paging, total) };
};

export const updateEnquiry = async (user, id, { note, followUpAt, ...patch }) => {
  const enquiry = await loadInScope(Enquiry, id, user, { label: 'Enquiry', permission: PERMISSIONS.RESIDENTS_WRITE });
  if (enquiry.status === 'converted' && patch.status && patch.status !== 'converted') throw ApiError.conflict('A converted enquiry is now a resident');
  if (patch.status === 'converted') throw ApiError.badRequest('Use "Convert to resident" to convert an enquiry');
  Object.assign(enquiry, patch);
  if (followUpAt !== undefined) enquiry.followUpAt = followUpAt ?? undefined;
  if (patch.status && patch.status !== 'lost') enquiry.lostReason = undefined;
  if (note) enquiry.notes.push({ text: note, by: user._id, byName: user.name });
  await enquiry.save();
  return present(enquiry);
};

export const convertToResident = async (user, id, { email } = {}) => {
  const enquiry = await loadInScope(Enquiry, id, user, { label: 'Enquiry', permission: PERMISSIONS.RESIDENTS_WRITE });
  if (enquiry.status === 'converted') throw ApiError.conflict('This enquiry is already a resident');
  const resident = await createResident(user, {
    propertyId: enquiry.property,
    fullName: enquiry.name,
    phone: enquiry.phone,
    ...((email ?? enquiry.email) && { email: email ?? enquiry.email }),
    notes: enquiry.message ? `From enquiry: ${enquiry.message}`.slice(0, 1000) : undefined,
  });
  enquiry.status = 'converted';
  enquiry.resident = resident._id;
  enquiry.followUpAt = undefined;
  enquiry.notes.push({ text: 'Converted to resident', by: user._id, byName: user.name });
  await enquiry.save();
  return { enquiry: present(enquiry), residentId: String(resident._id) };
};
