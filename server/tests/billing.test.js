import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { logger } from '../src/utils/logger.js';
import crypto from 'node:crypto';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { ensureIndexes } from '../src/config/db.js';
import { Subscription } from '../src/models/Subscription.js';
import { User } from '../src/models/User.js';
import { makeProperty, password, registerOwner, wipeAll } from './helpers.js';

const PER_BED = () => env.PLAN_PRICE_PER_BED_RUPEES * 100;

beforeAll(async () => {
  await mongoose.connect(env.MONGO_URI);
  await ensureIndexes();
});
afterAll(() => mongoose.disconnect());
beforeEach(wipeAll);
afterEach(() => vi.unstubAllGlobals());

const sign = (orderId, paymentId) => crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

const stubGateway = () => {
  const orders = new Map();
  const payments = new Map();
  vi.stubGlobal('fetch', vi.fn(async (url, init = {}) => {
    const path = String(url).replace('https://api.razorpay.com/v1', '');
    if (init.method === 'POST' && path === '/orders') {
      const order = { id: `order_${orders.size + 1}ABCDEF`, ...JSON.parse(init.body) };
      orders.set(order.id, order);
      return { ok: true, json: async () => order };
    }
    if (path.startsWith('/payments/')) {
      const entry = payments.get(decodeURIComponent(path.replace('/payments/', '')));
      return entry ? { ok: true, json: async () => ({ status: 'captured', currency: 'INR', ...entry }) } : { ok: false, json: async () => ({}) };
    }
    const order = orders.get(path.replace('/orders/', ''));
    return order ? { ok: true, json: async () => order } : { ok: false, json: async () => ({}) };
  }));
  return { capture: (paymentId, orderId) => payments.set(paymentId, { order_id: orderId, amount: orders.get(orderId).amount }) };
};

const expireTrial = (ownerId) => Subscription.updateOne({ owner: ownerId }, { trialEndsAt: new Date(Date.now() - 1000), $unset: { paidUntil: 1 } });

const makeSuperAdmin = async () => {
  const user = new User({ name: 'Boss', email: 'boss@example.com', role: 'superadmin', emailVerified: true });
  user.password = password;
  await user.save();
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: 'boss@example.com', password });
  return agent;
};

describe('owner plan', () => {
  it('starts every owner on a free trial', async () => {
    const owner = await registerOwner();
    const { plan, canPay } = (await owner.get('/api/billing')).body.data;
    // No beds yet: billed as one bed at the per-bed price.
    expect(plan).toMatchObject({ status: 'trialing', daysLeft: env.TRIAL_DAYS, beds: 1, pricePerBedPaise: PER_BED(), pricePerMonthPaise: PER_BED() });
    expect(canPay).toBe(true);
  });

  it('makes an expired workspace read-only, but still lets the owner read, sign in and pay', async () => {
    const owner = await registerOwner();
    await makeProperty(owner);
    await owner.get('/api/billing');
    await expireTrial(owner.userId);

    const write = await owner.post('/api/properties').send({ name: 'Another PG', address: { line1: '1 Road', city: 'Pune', state: 'MH', pincode: '411001' } });
    expect(write.status).toBe(402);
    expect(write.body.code ?? write.body.error?.code).toBeDefined();
    expect((await owner.get('/api/properties')).status).toBe(200);
    expect((await owner.get('/api/billing')).body.data.plan.status).toBe('expired');
  });

  it('reopens the workspace after a verified Razorpay payment, once per payment', async () => {
    const owner = await registerOwner();
    await makeProperty(owner, { beds: 10 });
    await owner.get('/api/billing');
    await expireTrial(owner.userId);
    const gw = stubGateway();

    const order = (await owner.post('/api/billing/order').send({ months: 2 })).body.data.order;
    expect(order.amountPaise).toBe(10 * PER_BED() * 2); // 10 beds, 2 months
    gw.capture('pay_PLAN0001', order.orderId);
    const body = { razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_PLAN0001', razorpay_signature: sign(order.orderId, 'pay_PLAN0001') };

    const first = await owner.post('/api/billing/verify').send(body);
    expect(first.status).toBe(200);
    expect(first.body.data.plan).toMatchObject({ status: 'active', daysLeft: 60 });
    const again = await owner.post('/api/billing/verify').send(body);
    expect(again.body.data.plan.daysLeft).toBe(60); // not extended twice

    const write = await owner.post('/api/properties').send({ name: 'Another PG', address: { line1: '1 Road', city: 'Pune', state: 'MH', pincode: '411001' } });
    expect(write.status).toBe(201);
  });

  it('rejects a bad signature and another owner’s payment', async () => {
    const a = await registerOwner();
    const b = await registerOwner();
    const gw = stubGateway();
    const order = (await a.post('/api/billing/order').send({ months: 1 })).body.data.order;
    gw.capture('pay_PLAN0002', order.orderId);

    const forged = await a.post('/api/billing/verify').send({ razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_PLAN0002', razorpay_signature: 'nope' });
    expect(forged.status).toBe(400);
    const stolen = await b.post('/api/billing/verify').send({ razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_PLAN0002', razorpay_signature: sign(order.orderId, 'pay_PLAN0002') });
    expect(stolen.status).toBe(403);
  });
});

describe('superadmin', () => {
  it('is granted only when the person proves the mailbox and sets their own credentials', async () => {
    const spy = vi.spyOn(logger, 'info');
    const token = (kind) => spy.mock.calls.map((c) => c[0]).findLast((m) => m.includes(`${kind} token`)).split(': ').pop();

    // Registering the address, even verifying it by link, or logging in with the password is not enough...
    const reg = await request(app).post('/api/auth/register').send({ name: 'Boss', email: 'boss@example.com', password, role: 'owner' });
    expect(reg.body.data.user.role).toBe('owner');
    await request(app).post('/api/auth/verify-email').send({ token: token('email verification') });
    const login = await request(app).post('/api/auth/login').send({ email: 'boss@example.com', password });
    expect(login.body.data.user.role).toBe('owner');

    // ...but a password reset (the link goes to the mailbox and the new password is the person's own) is.
    await request(app).post('/api/auth/forgot-password').send({ email: 'boss@example.com' });
    await request(app).post('/api/auth/reset-password').send({ token: token('password reset'), password: 'NewPassw0rdOK' });
    const after = await request(app).post('/api/auth/login').send({ email: 'boss@example.com', password: 'NewPassw0rdOK' });
    expect(after.body.data.user.role).toBe('superadmin');
    spy.mockRestore();
  });

  it('sees and manages every owner’s property, and can monitor the platform', async () => {
    const owner = await registerOwner();
    const { property } = await makeProperty(owner);
    const boss = await makeSuperAdmin();

    const list = (await boss.get('/api/properties')).body.data.items;
    expect(list.map((p) => p.id)).toContain(property.id);
    expect((await boss.get(`/api/properties/${property.id}`)).status).toBe(200);

    const overview = (await boss.get('/api/admin/platform/overview')).body.data;
    expect(overview).toMatchObject({ owners: 1, properties: 1, trialing: 1 });
    const owners = (await boss.get('/api/admin/platform/owners')).body.data.items;
    expect(owners[0]).toMatchObject({ email: owner.email, properties: 1, plan: { status: 'trialing' } });
  });

  it('can grant extra days, suspend an owner, and nobody else can', async () => {
    const owner = await registerOwner();
    const boss = await makeSuperAdmin();
    await owner.get('/api/billing');

    expect((await owner.get('/api/admin/platform/overview')).status).toBe(403);
    const extended = await boss.post(`/api/admin/platform/owners/${owner.userId}/extend`).send({ days: 30 });
    expect(extended.body.data.plan).toMatchObject({ status: 'active', daysLeft: 30 });

    await boss.patch(`/api/admin/platform/owners/${owner.userId}`).send({ status: 'suspended' });
    expect((await owner.get('/api/billing')).status).toBe(403);
  });
});
