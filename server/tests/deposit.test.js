import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { ensureIndexes } from '../src/config/db.js';
import { RentCharge } from '../src/models/RentCharge.js';
import { DEPOSIT, RENT, currentPeriod, pay, wipeAll, world } from './helpers.js';

beforeAll(async () => {
  await mongoose.connect(env.MONGO_URI);
  await ensureIndexes();
});
afterAll(() => mongoose.disconnect());
beforeEach(wipeAll);

describe('security deposit receipt', () => {
  it('issues one numbered receipt once the deposit is recorded as received, and renders it as a PDF', async () => {
    const ctx = await world();
    const before = await ctx.owner.get(`/api/stays/${ctx.stay.id}/deposit-receipt`);
    expect(before.status).toBe(404); // nothing issued yet

    const res = await ctx.owner.post(`/api/stays/${ctx.stay.id}/deposit/receive`).send({ method: 'upi', reference: 'UTR998877' });
    expect(res.status).toBe(201);
    expect(res.body.data.depositReceipt.number).toMatch(/^DEP-[A-Z0-9]{7}\d{4}-0001$/);

    const again = await ctx.owner.post(`/api/stays/${ctx.stay.id}/deposit/receive`).send({ method: 'cash' });
    expect(again.status).toBe(409); // never a second receipt for the same deposit

    const doc = (await ctx.owner.get(`/api/stays/${ctx.stay.id}/deposit-receipt`)).body.data.invoice;
    expect(doc.document).toMatchObject({ title: 'Security Deposit Receipt', number: res.body.data.depositReceipt.number });
    expect(doc.totals.grandTotalPaise).toBe(DEPOSIT);
    expect(doc.lines[0]).toMatchObject({ description: 'Refundable security deposit', grossPaise: DEPOSIT, taxPaise: 0 });
    expect(doc.payment).toMatchObject({ methodLabel: 'UPI', reference: 'UTR998877' });
    expect(doc.tax.note).toMatch(/not rent/);

    const pdf = await ctx.owner.get(`/api/stays/${ctx.stay.id}/deposit-receipt/pdf`).buffer(true).parse((r, cb) => { const c = []; r.on('data', (d) => c.push(d)); r.on('end', () => cb(null, Buffer.concat(c))); });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toMatch(/pdf/);
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('is not rent: recording it changes no rent figure', async () => {
    const ctx = await world();
    await ctx.owner.post(`/api/stays/${ctx.stay.id}/deposit/receive`).send({ method: 'cash' });
    expect(await RentCharge.countDocuments({})).toBe(0);
  });

  it('keeps students out', async () => {
    const ctx = await world();
    expect((await ctx.student.post(`/api/stays/${ctx.stay.id}/deposit/receive`).send({ method: 'cash' })).status).toBe(403);
  });
});

describe('first payment with no charge yet', () => {
  it('creates this month\'s rent charge so the money counts as rent paid, not an advance', async () => {
    const ctx = await world();
    expect(await RentCharge.countDocuments({})).toBe(0);
    const res = await pay(ctx.owner, ctx, RENT / 2);
    expect(res.status).toBe(201);
    expect(res.body.data.payment.advancePaise).toBe(0);
    const charge = await RentCharge.findOne({ resident: ctx.resident.id }).lean();
    expect(charge).toMatchObject({ periodKey: currentPeriod(), paidPaise: RENT / 2, status: 'partial' });
  });

  it('previews the month\'s rent being created before the payment is saved', async () => {
    const ctx = await world();
    const preview = await pay(ctx.owner, ctx, RENT, { dryRun: true });
    expect(preview.status).toBe(200);
    expect(preview.body.data).toMatchObject({ dryRun: true, advancePaise: 0, currentOutstandingPaise: RENT, projectedOutstandingPaise: 0 });
    expect(preview.body.data.allocations[0]).toMatchObject({ periodKey: currentPeriod(), amountPaise: RENT });
    expect(await RentCharge.countDocuments({})).toBe(0); // a preview writes nothing
  });

  it('a full month paid in cash at the start of the month shows as rent paid', async () => {
    const ctx = await world();
    const res = await pay(ctx.owner, ctx, RENT, { method: 'cash' });
    expect(res.status).toBe(201);
    expect(await RentCharge.findOne({ resident: ctx.resident.id }).lean()).toMatchObject({ paidPaise: RENT, status: 'paid' });
  });
});

describe('monthly charges without anyone pressing the button', () => {
  it('the daily job creates this month\'s charge for every active stay, once', async () => {
    const { runChargeGeneration } = await import('../src/jobs/chargeGeneration.js');
    const ctx = await world();
    expect(await RentCharge.countDocuments({})).toBe(0);
    expect(await runChargeGeneration()).toMatchObject({ periodKey: currentPeriod(), created: 1 });
    expect(await RentCharge.countDocuments({ resident: ctx.resident.id })).toBe(1);
    expect(await runChargeGeneration()).toMatchObject({ created: 0 }); // running again changes nothing
    // and a cash payment now lands straight on that charge
    expect((await pay(ctx.owner, ctx, RENT, { method: 'cash' })).status).toBe(201);
    expect(await RentCharge.findOne({ resident: ctx.resident.id }).lean()).toMatchObject({ status: 'paid' });
  });

  it('the scheduler endpoint refuses callers without the secret', async () => {
    const { default: request } = await import('supertest');
    const { default: app } = await import('../src/app.js');
    const res = await request(app).get('/api/cron/daily');
    expect([401, 503]).toContain(res.status); // 503 when CRON_SECRET is unset, 401 when set and wrong
  });
});
