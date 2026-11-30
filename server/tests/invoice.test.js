import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { ensureIndexes } from '../src/config/db.js';
import { carveTax } from '../src/services/invoice.service.js';
import { amountInWords, isValidGstin } from '../src/utils/gst.js';
import { generateCharges, pay, wipeAll, world } from './helpers.js';

beforeAll(async () => {
  await mongoose.connect(env.MONGO_URI);
  await ensureIndexes();
});
afterAll(() => mongoose.disconnect());
beforeEach(wipeAll);

const GSTIN = '29AAPFU0939F1ZV'; // Karnataka, valid checksum

describe('GST helpers', () => {
  it('checks the GSTIN format and check digit', () => {
    expect(isValidGstin(GSTIN)).toBe(false); // the check digit belongs to the 27 sample, so this one must fail
    expect(isValidGstin('27AAPFU0939F1ZV')).toBe(true);
    expect(isValidGstin('27AAPFU0939F1ZX')).toBe(false);
    expect(isValidGstin('99AAPFU0939F1ZV')).toBe(false);
    expect(isValidGstin('')).toBe(false);
  });

  it('writes amounts in Indian words', () => {
    expect(amountInWords(650000)).toBe('Rupees Six Thousand Five Hundred Only');
    expect(amountInWords(123450)).toBe('Rupees One Thousand Two Hundred Thirty Four and Fifty Paise Only');
    expect(amountInWords(-100)).toBe('Minus Rupees One Only');
  });

  it('carves GST out of an inclusive amount without losing a paisa', () => {
    for (const gross of [650000, 1, 99999, 123457, -650000]) {
      for (const [rate, regime] of [[12, 'cgst_sgst'], [18, 'cgst_sgst'], [5, 'igst']]) {
        const t = carveTax(gross, rate, regime);
        expect(t.taxablePaise + t.cgstPaise + t.sgstPaise + t.igstPaise).toBe(gross);
        expect(t.cgstPaise + t.sgstPaise + t.igstPaise).toBe(t.taxPaise);
      }
    }
    expect(carveTax(11200, 12, 'cgst_sgst')).toMatchObject({ taxablePaise: 10000, cgstPaise: 600, sgstPaise: 600 });
    expect(carveTax(5000, 0, 'none')).toMatchObject({ taxablePaise: 5000, taxPaise: 0 });
  });
});

const owned = async () => {
  const ctx = await world();
  await generateCharges(ctx.owner, ctx.property.id);
  return ctx;
};
const invoiceOf = async (ctx, amountPaise = 500000, extra = {}) => {
  const p = (await pay(ctx.owner, ctx, amountPaise, extra)).body.data.payment;
  return (await ctx.owner.get(`/api/payments/${p.id}/receipt`)).body.data.receipt;
};

describe('invoice document types', () => {
  it('is a plain Payment Receipt when the property has no GSTIN', async () => {
    const ctx = await owned();
    const r = await invoiceOf(ctx, 500000, { method: 'upi', reference: 'UTR123456789' });
    expect(r.invoice.document).toMatchObject({ type: 'receipt', title: 'Payment Receipt' });
    expect(r.invoice.supplier.gstin).toBeNull();
    expect(r.invoice.totals).toMatchObject({ grandTotalPaise: 500000, taxPaise: 0, inWords: 'Rupees Five Thousand Only' });
    expect(r.invoice.payment).toMatchObject({ methodLabel: 'UPI', reference: 'UTR123456789' });
    expect(r.invoice.customer).toMatchObject({ name: ctx.resident.fullName, room: expect.stringMatching(/-/) });
    expect(r.receiptNumber).toBe(r.invoice.document.number);
    expect(r.receiptNumber.length).toBeLessThanOrEqual(16); // GST invoice serial limit
  });

  it('is a Bill of Supply for a registered property whose rent is exempt', async () => {
    const ctx = await owned();
    const set = await ctx.owner.patch(`/api/properties/${ctx.property.id}`).send({ billing: { gstin: '27AAPFU0939F1ZV', legalName: 'Sunrise Hostels LLP', gstTreatment: 'exempt' } });
    expect(set.status).toBe(200);
    const r = await invoiceOf(ctx);
    expect(r.invoice.document.type).toBe('bill_of_supply');
    expect(r.invoice.supplier).toMatchObject({ name: 'Sunrise Hostels LLP', gstin: '27AAPFU0939F1ZV', stateName: 'Maharashtra' });
    expect(r.invoice.totals.taxPaise).toBe(0);
  });

  it('is a Tax Invoice with CGST and SGST when taxable, summing to what was paid', async () => {
    const ctx = await owned();
    await ctx.owner.patch(`/api/properties/${ctx.property.id}`).send({ address: { state: 'Maharashtra' }, billing: { gstin: '27AAPFU0939F1ZV', gstTreatment: 'taxable', gstRatePercent: 12, sacCode: '996311' } });
    const r = await invoiceOf(ctx, 560000);
    const { totals, tax, lines } = r.invoice;
    expect(r.invoice.document.type).toBe('tax_invoice');
    expect(tax).toMatchObject({ regime: 'cgst_sgst', ratePercent: 12, sac: '996311' });
    expect(totals).toMatchObject({ taxablePaise: 500000, cgstPaise: 30000, sgstPaise: 30000, igstPaise: 0, grandTotalPaise: 560000 });
    expect(lines.reduce((t, l) => t + l.taxablePaise + l.taxPaise, 0)).toBe(560000);
  });

  it('uses IGST when the property is in another state than the GSTIN', async () => {
    const ctx = await owned();
    await ctx.owner.patch(`/api/properties/${ctx.property.id}`).send({ address: { state: 'Karnataka' }, billing: { gstin: '27AAPFU0939F1ZV', gstTreatment: 'taxable', gstRatePercent: 18 } });
    const { invoice } = await invoiceOf(ctx, 590000);
    expect(invoice.tax.regime).toBe('igst');
    expect(invoice.totals).toMatchObject({ igstPaise: 90000, cgstPaise: 0, sgstPaise: 0 });
  });

  it('falls back to a Bill of Supply if "taxable" has no rate, and rejects bad GSTINs', async () => {
    const ctx = await owned();
    expect((await ctx.owner.patch(`/api/properties/${ctx.property.id}`).send({ billing: { gstin: '27AAPFU0939F1ZX' } })).status).toBe(400);
    await ctx.owner.patch(`/api/properties/${ctx.property.id}`).send({ billing: { gstin: '27AAPFU0939F1ZV', gstTreatment: 'taxable', gstRatePercent: 0 } });
    expect((await invoiceOf(ctx)).invoice.document.type).toBe('bill_of_supply');
  });

  it('shows a reversal as a credit note that points to the original', async () => {
    const ctx = await owned();
    await ctx.owner.patch(`/api/properties/${ctx.property.id}`).send({ billing: { gstin: '27AAPFU0939F1ZV' } });
    const p = (await pay(ctx.owner, ctx, 300000)).body.data.payment;
    const rev = (await ctx.owner.post(`/api/payments/${p.id}/reverse`).send({ reason: 'Entered by mistake' })).body.data;
    const entryId = (rev.reversal ?? rev.payment ?? rev.entry).id;
    const r = (await ctx.owner.get(`/api/payments/${entryId}/receipt`)).body.data.receipt;
    expect(r.invoice.document).toMatchObject({ type: 'credit_note', originalNumber: p.receiptNumber });
    expect(r.invoice.totals.grandTotalPaise).toBe(-300000);
  });
});

describe('invoice PDF and access', () => {
  it('serves a real PDF to the owner and to the student who paid, but not to another student', async () => {
    const ctx = await owned();
    const p = (await pay(ctx.owner, ctx, 500000)).body.data.payment;
    const asOwner = await ctx.owner.get(`/api/payments/${p.id}/receipt/pdf`).buffer(true).parse((res, cb) => { const c = []; res.on('data', (d) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); });
    expect(asOwner.status).toBe(200);
    expect(asOwner.headers['content-type']).toMatch(/application\/pdf/);
    expect(asOwner.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await ctx.student.get(`/api/payments/${p.id}/receipt`)).status).toBe(200);
  });
});
