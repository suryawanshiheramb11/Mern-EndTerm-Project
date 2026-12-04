import { Property } from '../models/Property.js';
import { Stay } from '../models/Stay.js';
import { User } from '../models/User.js';
import { PERMISSIONS } from '../config/permissions.js';
import { ApiError } from '../utils/ApiError.js';
import { businessToday } from '../utils/dates.js';
import { amountInWords, gstStateName, isValidGstin } from '../utils/gst.js';
import { writeAudit } from './audit.service.js';
import { nextSeq } from './counter.service.js';
import { ensurePropertyCode } from './payment.service.js';
import { loadInScope } from './scope.js';

/*
 * The security deposit is a refundable liability, not income, so it is not a payment against rent. Recording that it was
 * handed over issues a numbered Security Deposit Receipt. It is drawn by the same PDF renderer as rent receipts, which is
 * why buildDepositReceipt returns the invoice payload shape.
 */

const METHOD_LABEL = { cash: 'Cash', upi: 'UPI', bank: 'Bank transfer', card: 'Card', other: 'Other' };

const depositNumberFor = async (property) => {
  const code = await ensurePropertyCode(property);
  const [year, month] = businessToday().toISOString().slice(0, 7).split('-');
  const seq = await nextSeq(`deposit:${code}-${year}-${month}`);
  return `DEP-${code}${year.slice(2)}${month}-${String(seq).padStart(4, '0')}`;
};

export const recordDepositReceived = async (user, stayId, { method, reference, receivedAt }) => {
  const stay = await loadInScope(Stay, stayId, user, { label: 'Stay', permission: PERMISSIONS.PAYMENTS_RECORD });
  if (!stay.depositPaise) throw ApiError.conflict('This stay has no security deposit');
  if (stay.depositReceipt?.number) throw ApiError.conflict(`Deposit already recorded as received (${stay.depositReceipt.number})`);
  const when = receivedAt ?? businessToday();
  if (when.getTime() > Date.now() + 24 * 60 * 60 * 1000) throw ApiError.badRequest('Validation failed', [{ field: 'receivedAt', message: 'Cannot be in the future' }]);

  const property = await Property.findById(stay.property).lean();
  const number = await depositNumberFor(property);
  const receipt = { number, receivedAt: when, method, ...(reference && { reference }), receivedBy: user._id, recordedAt: new Date() };
  // Guarded write: two simultaneous clicks cannot issue two receipts for one deposit.
  const result = await Stay.updateOne({ _id: stay._id, 'depositReceipt.number': { $exists: false } }, { $set: { depositReceipt: receipt } });
  if (!result.modifiedCount) throw ApiError.conflict('Deposit already recorded as received');

  await writeAudit({ user, action: 'deposit.receive', entityType: 'Stay', entityId: stay._id, property: stay.property, after: { number, amountPaise: stay.depositPaise, method } });
  return { stayId: String(stay._id), depositReceipt: receipt };
};

export const buildDepositReceipt = async (user, stayId) => {
  const scoped = await loadInScope(Stay, stayId, user, { label: 'Stay', permission: PERMISSIONS.PAYMENTS_VIEW });
  const stay = await Stay.findById(scoped._id)
    .populate('resident', 'fullName phone email permanentAddress billingName')
    .populate('room', 'number')
    .populate('bed', 'label')
    .populate('depositReceipt.receivedBy', 'name')
    .lean();
  if (!stay.depositReceipt?.number) throw ApiError.notFound('The deposit has not been recorded as received yet');

  const property = await Property.findById(stay.property).lean();
  const owner = await User.findById(property.owner, { name: 1 }).lean();
  const b = property.billing ?? {};
  const registered = isValidGstin(b.gstin);
  const r = stay.depositReceipt;
  const zero = { taxablePaise: stay.depositPaise, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, taxPaise: 0 };

  return {
    document: { type: 'deposit_receipt', title: 'Security Deposit Receipt', number: r.number, issuedAt: r.recordedAt, originalNumber: null },
    status: { value: 'verified', verified: true, reversedByReceipt: null },
    supplier: {
      name: b.legalName || property.name,
      tradeName: property.name,
      address: [property.address.line1, property.address.line2, `${property.address.city}, ${property.address.state} ${property.address.pincode}`].filter(Boolean),
      phone: property.contact?.phone ?? null,
      email: property.contact?.email ?? null,
      gstin: registered ? b.gstin : null,
      pan: b.pan || null,
      stateCode: null,
      stateName: null,
    },
    customer: {
      name: stay.resident.billingName || stay.resident.fullName,
      residentName: stay.resident.fullName,
      phone: stay.resident.phone ?? null,
      email: stay.resident.email ?? null,
      address: stay.resident.permanentAddress ?? null,
      gstin: null,
      room: `${stay.room?.number ?? ''}${stay.bed?.label ? `-${stay.bed.label}` : ''}`,
    },
    placeOfSupply: gstStateName(null) ?? property.address.state,
    tax: {
      type: 'receipt',
      regime: 'none',
      ratePercent: 0,
      sac: '',
      note: 'Refundable security deposit held on behalf of the resident. It is not rent and no GST is charged on it. It is returned at check-out after any dues are settled.',
    },
    lines: [{ no: 1, description: 'Refundable security deposit', detail: `Held for room ${stay.room?.number ?? ''}${stay.bed?.label ? `, bed ${stay.bed.label}` : ''}`, sac: '', ratePercent: 0, grossPaise: stay.depositPaise, ...zero }],
    totals: { ...zero, grandTotalPaise: stay.depositPaise, inWords: amountInWords(stay.depositPaise) },
    payment: {
      method: r.method,
      methodLabel: METHOD_LABEL[r.method] ?? r.method,
      reference: r.reference ?? null,
      paidAt: r.receivedAt,
      recordedAt: r.recordedAt,
      receivedBy: r.receivedBy?.name ?? null,
      online: false,
      notes: null,
    },
    balance: { outstandingPaise: 0, advancesPaise: 0, asOf: r.recordedAt },
    bank: null,
    terms: b.terms || null,
    signatory: b.signatory || owner?.name || null,
  };
};
