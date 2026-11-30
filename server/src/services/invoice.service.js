import { Payment } from '../models/Payment.js';
import { Property } from '../models/Property.js';
import { Stay } from '../models/Stay.js';
import { User } from '../models/User.js';
import { amountInWords, gstStateCode, gstStateName, isValidGstin, stateCodeFromName } from '../utils/gst.js';
import { PERMISSIONS } from '../config/permissions.js';
import { getResidentBalance } from './balance.service.js';
import { loadInScope } from './scope.js';

/*
 * One invoice payload for every renderer (the on-screen view and the PDF). All money is integer paise.
 *
 *   document type   GSTIN set and treatment "taxable" with a rate   -> Tax Invoice (CGST+SGST, or IGST)
 *                   GSTIN set, otherwise                             -> Bill of Supply (exempt supply)
 *                   no GSTIN                                         -> Payment Receipt
 *                   reversal entry                                   -> Credit Note (Refund Receipt without a GSTIN)
 *
 * Rent amounts are treated as GST-inclusive: tax is carved out of what was paid, so the total always
 * equals the amount received. Whether rent is exempt or taxable is the owner's call (set per property).
 */

const METHOD_LABEL = { cash: 'Cash', upi: 'UPI', bank: 'Bank transfer', card: 'Card', razorpay: 'Online (Razorpay)', other: 'Other' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const periodLabel = (periodKey) => {
  const [y, m] = periodKey.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { label: `${MONTHS[m - 1]} ${y}`, from: `${y}-${String(m).padStart(2, '0')}-01`, to: `${y}-${String(m).padStart(2, '0')}-${String(last).padStart(2, '0')}` };
};

/** Splits a GST-inclusive amount into its taxable value and tax, keeping the sign and the exact total. */
export const carveTax = (grossPaise, ratePercent, regime) => {
  if (!ratePercent || regime === 'none') return { taxablePaise: grossPaise, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, taxPaise: 0 };
  const sign = grossPaise < 0 ? -1 : 1;
  const abs = Math.abs(grossPaise);
  const taxablePaise = Math.round((abs * 100) / (100 + ratePercent));
  const tax = abs - taxablePaise;
  if (regime === 'igst') return { taxablePaise: sign * taxablePaise, cgstPaise: 0, sgstPaise: 0, igstPaise: sign * tax, taxPaise: sign * tax };
  const cgst = Math.floor(tax / 2);
  return { taxablePaise: sign * taxablePaise, cgstPaise: sign * cgst, sgstPaise: sign * (tax - cgst), igstPaise: 0, taxPaise: sign * tax };
};

const sum = (rows, key) => rows.reduce((t, r) => t + r[key], 0);

export const buildInvoice = async (user, id) => {
  const scoped = await loadInScope(Payment, id, user, { label: 'Payment', permission: PERMISSIONS.PAYMENTS_VIEW });
  const payment = await Payment.findById(scoped._id)
    .populate('resident', 'fullName phone email permanentAddress billingName gstin')
    .populate('receivedBy', 'name')
    .populate({ path: 'allocations.charge', select: 'periodKey stay' })
    .lean();

  const [property, original, reversal, balance] = await Promise.all([
    Property.findById(payment.property).lean(),
    payment.reversalOf ? Payment.findById(payment.reversalOf, { receiptNumber: 1, paidAt: 1 }).lean() : null,
    payment.status === 'reversed' ? Payment.findOne({ property: payment.property, reversalOf: payment._id }, { receiptNumber: 1 }).lean() : null,
    getResidentBalance(payment.resident._id),
  ]);
  const owner = await User.findById(property.owner, { name: 1 }).lean();

  // The room and bed this payment was for: the stay of its first charge, else the resident's latest stay.
  const stayId = payment.allocations.find((a) => a.charge?.stay)?.charge.stay;
  const stay = await (stayId ? Stay.findById(stayId) : Stay.findOne({ resident: payment.resident._id }).sort({ createdAt: -1 }))
    .populate('room', 'number').populate('bed', 'label').lean();

  /* ---- who is supplying, and how it is taxed ---- */
  const b = property.billing ?? {};
  const registered = isValidGstin(b.gstin);
  const rate = Number(b.gstRatePercent) || 0;
  const taxable = registered && b.gstTreatment === 'taxable' && rate > 0;
  const supplierState = gstStateCode(b.gstin);
  const placeCode = stateCodeFromName(property.address.state) ?? supplierState; // place of supply: where the property is
  const regime = !taxable ? 'none' : placeCode === supplierState ? 'cgst_sgst' : 'igst';
  const sac = b.sacCode || '996311';

  const credit = Boolean(payment.reversalOf);
  const type = credit ? (registered ? 'credit_note' : 'refund_receipt') : !registered ? 'receipt' : taxable ? 'tax_invoice' : 'bill_of_supply';
  const title = { tax_invoice: 'Tax Invoice', bill_of_supply: 'Bill of Supply', receipt: 'Payment Receipt', credit_note: 'Credit Note', refund_receipt: 'Refund Receipt' }[type];

  /* ---- lines ---- */
  const rows = payment.allocations.map((a) => {
    const p = periodLabel(a.charge.periodKey);
    return { description: `Accommodation rent, ${p.label}`, detail: `Period ${p.from} to ${p.to}`, grossPaise: a.amountPaise };
  });
  if (payment.advancePaise) rows.push({ description: 'Advance rent', detail: 'Held and adjusted against future rent', grossPaise: payment.advancePaise });
  const lines = rows.map((r, i) => ({ no: i + 1, ...r, sac, ratePercent: taxable ? rate : 0, ...carveTax(r.grossPaise, taxable ? rate : 0, regime) }));

  const totals = {
    taxablePaise: sum(lines, 'taxablePaise'),
    cgstPaise: sum(lines, 'cgstPaise'),
    sgstPaise: sum(lines, 'sgstPaise'),
    igstPaise: sum(lines, 'igstPaise'),
    taxPaise: sum(lines, 'taxPaise'),
    grandTotalPaise: payment.amountPaise,
  };
  totals.inWords = amountInWords(totals.grandTotalPaise);

  const customerGstin = isValidGstin(payment.resident.gstin) ? payment.resident.gstin : null;
  const note = {
    tax_invoice: `GST is included in the amount: ${rate}% (${regime === 'igst' ? `IGST ${rate}%` : `CGST ${rate / 2}% + SGST ${rate / 2}%`}).`,
    bill_of_supply: 'Exempt supply of accommodation service. No GST is charged or collected.',
    receipt: 'The supplier is not registered under GST. No GST is charged.',
    credit_note: 'Credit note for the payment reversed below.',
    refund_receipt: 'Reversal of an earlier receipt.',
  }[type];

  return {
    document: { type, title, number: payment.receiptNumber, issuedAt: payment.createdAt, originalNumber: original?.receiptNumber ?? null },
    status: { value: payment.status, verified: payment.status === 'verified', reversedByReceipt: reversal?.receiptNumber ?? null },
    supplier: {
      name: b.legalName || property.name,
      tradeName: property.name,
      address: [property.address.line1, property.address.line2, `${property.address.city}, ${property.address.state} ${property.address.pincode}`].filter(Boolean),
      phone: property.contact?.phone ?? null,
      email: property.contact?.email ?? null,
      gstin: registered ? b.gstin : null,
      pan: b.pan || null,
      stateCode: registered ? supplierState : null,
      stateName: registered ? gstStateName(supplierState) : null,
    },
    customer: {
      name: payment.resident.billingName || payment.resident.fullName,
      residentName: payment.resident.fullName,
      phone: payment.resident.phone ?? null,
      email: payment.resident.email ?? null,
      address: payment.resident.permanentAddress ?? null,
      gstin: customerGstin,
      room: stay ? `${stay.room?.number ?? ''}${stay.bed?.label ? `-${stay.bed.label}` : ''}` : null,
    },
    placeOfSupply: gstStateName(placeCode) ?? property.address.state,
    tax: { type, regime, ratePercent: taxable ? rate : 0, sac, note },
    lines,
    totals,
    payment: {
      method: payment.method,
      methodLabel: METHOD_LABEL[payment.method] ?? payment.method,
      reference: payment.reference ?? null,
      paidAt: payment.paidAt,
      recordedAt: payment.createdAt,
      receivedBy: payment.receivedBy?.name ?? null,
      online: payment.method === 'razorpay',
      notes: payment.notes ?? null,
    },
    balance: { outstandingPaise: balance.outstandingPaise, advancesPaise: balance.advancesPaise, asOf: balance.asOf },
    bank: b.bank?.accountNumber || b.bank?.upiId ? { ...b.bank } : null,
    terms: b.terms || null,
    signatory: b.signatory || owner?.name || null,
  };
};
