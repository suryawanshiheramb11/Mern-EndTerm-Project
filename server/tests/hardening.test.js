import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import crypto from 'node:crypto';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { ensureIndexes } from '../src/config/db.js';
import { logger } from '../src/utils/logger.js';
import { Subscription } from '../src/models/Subscription.js';
import { createStaff, generateCharges, makeProperty, password, pay, registerOwner, wipeAll, world } from './helpers.js';

beforeAll(async () => {
  await mongoose.connect(env.MONGO_URI);
  await ensureIndexes();
});
afterAll(() => mongoose.disconnect());
beforeEach(wipeAll);
afterEach(() => vi.unstubAllGlobals());

const sign = (orderId, paymentId) => crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
const gateway = ({ currency = 'INR' } = {}) => {
  const orders = new Map();
  const payments = new Map();
  vi.stubGlobal('fetch', vi.fn(async (url, init = {}) => {
    const path = String(url).replace('https://api.razorpay.com/v1', '');
    if (init.method === 'POST' && path === '/orders') {
      const order = { id: `order_${orders.size + 1}ABCDEF`, ...JSON.parse(init.body), currency };
      orders.set(order.id, order);
      return { ok: true, json: async () => order };
    }
    if (path.startsWith('/payments/')) {
      const entry = payments.get(decodeURIComponent(path.replace('/payments/', '')));
      return entry ? { ok: true, json: async () => ({ status: 'captured', currency, ...entry }) } : { ok: false, json: async () => ({}) };
    }
    const order = orders.get(path.replace('/orders/', ''));
    return order ? { ok: true, json: async () => order } : { ok: false, json: async () => ({}) };
  }));
  return { capture: (paymentId, orderId, extra = {}) => payments.set(paymentId, { order_id: orderId, amount: orders.get(orderId).amount, ...extra }) };
};

describe('account pre-hijacking', () => {
  it('kills a stranger’s password when the real owner proves the mailbox with an emailed code', async () => {
    const spy = vi.spyOn(logger, 'info');
    // An attacker registers the victim's address first, with a password they know.
    await request(app).post('/api/auth/register').send({ name: 'Mallory', email: 'victim@example.com', password, role: 'owner' });
    const attackerSession = request.agent(app);
    await attackerSession.post('/api/auth/login').send({ email: 'victim@example.com', password });
    expect((await attackerSession.get('/api/auth/me')).status).toBe(200);

    // The real person later signs in with a code sent to the mailbox.
    await request(app).post('/api/auth/otp/request').send({ email: 'victim@example.com' });
    const code = spy.mock.calls.map((c) => c[0]).findLast((m) => m.includes('sign-in code token')).split(': ').pop();
    const real = await request(app).post('/api/auth/otp/verify').send({ email: 'victim@example.com', code });
    expect(real.status).toBe(200);
    spy.mockRestore();

    // The attacker's password and session no longer work.
    expect((await request(app).post('/api/auth/login').send({ email: 'victim@example.com', password })).status).toBe(401);
    expect((await attackerSession.get('/api/auth/me')).status).toBe(401);
  });
});

describe('payments cannot be forged', () => {
  it('stops staff from recording a payment as a gateway payment', async () => {
    const ctx = await world();
    await generateCharges(ctx.owner, ctx.property.id);
    const res = await pay(ctx.owner, ctx, 100000, { method: 'razorpay', reference: 'pay_FAKE000000' });
    expect(res.status).toBe(400);
  });

  it('refuses a gateway payment that is not in rupees', async () => {
    const ctx = await world();
    await generateCharges(ctx.owner, ctx.property.id);
    const charge = (await ctx.student.get('/api/me/charges')).body.data.items[0];
    const gw = gateway({ currency: 'USD' });
    const order = (await ctx.student.post('/api/me/payments/razorpay/order').send({ chargeId: charge.id })).body.data.order;
    gw.capture('pay_USD0000001', order.orderId);
    const res = await ctx.student.post('/api/me/payments/razorpay/verify').send({ razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_USD0000001', razorpay_signature: sign(order.orderId, 'pay_USD0000001') });
    expect(res.status).toBe(400);
    expect((await ctx.student.get('/api/me/payments')).body.data.items).toHaveLength(0);
  });

  it('never lets a student pay someone else’s charge or use someone else’s order', async () => {
    const a = await world();
    const b = await world();
    await generateCharges(a.owner, a.property.id);
    await generateCharges(b.owner, b.property.id);
    const chargeOfA = (await a.student.get('/api/me/charges')).body.data.items[0];
    expect((await b.student.post('/api/me/payments/razorpay/order').send({ chargeId: chargeOfA.id })).status).toBe(404);

    const gw = gateway();
    const order = (await a.student.post('/api/me/payments/razorpay/order').send({ chargeId: chargeOfA.id })).body.data.order;
    gw.capture('pay_A00000001', order.orderId);
    const stolen = await b.student.post('/api/me/payments/razorpay/verify').send({ razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_A00000001', razorpay_signature: sign(order.orderId, 'pay_A00000001') });
    expect(stolen.status).toBe(404);
  });
});

describe('billing cannot be dodged', () => {
  it('stops an owner who paid for one bed from adding more, until they renew', async () => {
    const owner = await registerOwner();
    const { property, room } = await makeProperty(owner, { beds: 1 });
    const gw = gateway();
    const order = (await owner.post('/api/billing/order').send({ months: 1 })).body.data.order;
    gw.capture('pay_PLAN9999', order.orderId);
    await owner.post('/api/billing/verify').send({ razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_PLAN9999', razorpay_signature: sign(order.orderId, 'pay_PLAN9999') });
    expect((await Subscription.findOne({ owner: owner.userId })).bedsCovered).toBe(1);

    const more = await owner.post(`/api/properties/${property.id}/rooms/${room.id}/beds/bulk`).send({ count: 5 });
    expect(more.status).toBe(402);
    expect(more.body.code).toBe('BEDS_OVER_PLAN');

    // Renewing at the new size makes room for them.
    await Subscription.updateOne({ owner: owner.userId }, { bedsCovered: 20 });
    expect((await owner.post(`/api/properties/${property.id}/rooms/${room.id}/beds/bulk`).send({ count: 5 })).status).toBe(201);
  });

  it('does not cap a free trial', async () => {
    const owner = await registerOwner();
    const { property, room } = await makeProperty(owner, { beds: 1 });
    expect((await owner.post(`/api/properties/${property.id}/rooms/${room.id}/beds/bulk`).send({ count: 5 })).status).toBe(201);
  });
});

describe('access control spot checks', () => {
  it('keeps the platform admin routes and the leave link away from ordinary people', async () => {
    const ctx = await world();
    const warden = await createStaff('warden', ctx.property.id);
    for (const agent of [ctx.owner, warden, ctx.student]) {
      expect((await agent.get('/api/admin/platform/overview')).status).toBe(403);
      expect((await agent.get('/api/admin/platform/messages')).status).toBe(403);
    }
    expect((await request(app).get('/api/admin/platform/overview')).status).toBe(401);
    expect((await request(app).get(`/api/leaves/approval/${'0'.repeat(64)}`)).status).toBe(404);
  });

  it('does not accept operators or dotted keys smuggled into JSON bodies', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x', role: 'superadmin' })).status).toBe(400);
  });
});
