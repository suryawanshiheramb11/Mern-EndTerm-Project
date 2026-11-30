import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { ensureIndexes } from '../src/config/db.js';
import { outbox } from '../src/services/emailTransport.js';
import { User } from '../src/models/User.js';
import { createStaff, makeProperty, password, registerOwner, wipeAll } from './helpers.js';

beforeAll(async () => {
  await mongoose.connect(env.MONGO_URI);
  await ensureIndexes();
});
afterAll(() => mongoose.disconnect());
beforeEach(async () => {
  await wipeAll();
  outbox.length = 0;
});

const lead = (extra = {}) => ({ name: 'Rohan Mehta', phone: '9876501234', email: 'rohan@example.com', interest: 'single', message: 'Need a bed from next month', ...extra });
const setup = async () => {
  const owner = await registerOwner();
  const { property } = await makeProperty(owner, { beds: 4 });
  return { owner, property };
};
const publish = (ctx, about = 'Quiet PG near the metro.') => ctx.owner.patch(`/api/properties/${ctx.property.id}`).send({ listing: { enabled: true, about } });

describe('public enquiry page', () => {
  it('is hidden until the owner turns it on, then shows only published details', async () => {
    const ctx = await setup();
    expect((await request(app).get(`/api/public/properties/${ctx.property.id}`)).status).toBe(404);
    expect((await request(app).post(`/api/public/properties/${ctx.property.id}/enquiries`).send(lead())).status).toBe(404);

    await publish(ctx);
    const page = (await request(app).get(`/api/public/properties/${ctx.property.id}`)).body.data.property;
    expect(page).toMatchObject({ name: 'Sunrise PG', about: 'Quiet PG near the metro.', availableBeds: 4, address: { city: 'Pune' } });
    expect(page.rentFromPaise).toBeGreaterThan(0);
    expect(JSON.stringify(page)).not.toMatch(/owner|billing|gstin|bank/i);
  });

  it('turns a submission into a lead the owner and wardens hear about', async () => {
    const ctx = await setup();
    const warden = await createStaff('warden', ctx.property.id);
    await publish(ctx);
    const res = await request(app).post(`/api/public/properties/${ctx.property.id}/enquiries`).send(lead());
    expect(res.status).toBe(201);

    const list = (await ctx.owner.get('/api/enquiries')).body.data;
    expect(list.items[0]).toMatchObject({ name: 'Rohan Mehta', phone: '9876501234', status: 'new', source: 'website', interest: 'single' });
    expect(list.counts).toEqual({ new: 1 });
    expect((await warden.get('/api/enquiries')).body.data.items).toHaveLength(1);
    expect(outbox.some((m) => m.to === ctx.owner.email && /New enquiry/.test(m.subject))).toBe(true);
  });

  it('merges a repeat enquiry from the same phone, and rejects spam and bad input', async () => {
    const ctx = await setup();
    await publish(ctx);
    const url = `/api/public/properties/${ctx.property.id}/enquiries`;
    await request(app).post(url).send(lead());
    await request(app).post(url).send(lead({ name: 'Rohan M', message: 'Any update?' }));
    const [one, ...more] = (await ctx.owner.get('/api/enquiries')).body.data.items;
    expect(more).toHaveLength(0);
    expect(one).toMatchObject({ askedAgainCount: 1 });
    expect(one.notes[0].text).toMatch(/Any update/);

    expect((await request(app).post(url).send(lead({ website: 'http://spam' }))).status).toBe(400); // honeypot
    expect((await request(app).post(url).send(lead({ phone: 'abc' }))).status).toBe(400);
    expect((await request(app).post(url).send({ name: 'A' })).status).toBe(400);
  });
});

describe('managing leads', () => {
  it('moves a lead through the pipeline with notes and follow-ups, then converts it to a resident', async () => {
    const ctx = await setup();
    const added = await ctx.owner.post('/api/enquiries').send({ propertyId: ctx.property.id, ...lead(), source: 'walk_in' });
    expect(added.status).toBe(201);
    const id = added.body.data.enquiry.id;

    const step = await ctx.owner.patch(`/api/enquiries/${id}`).send({ status: 'visit_scheduled', followUpAt: '2030-01-10', note: 'Coming Saturday 11am' });
    expect(step.body.data.enquiry).toMatchObject({ status: 'visit_scheduled' });
    expect(step.body.data.enquiry.notes[0]).toMatchObject({ text: 'Coming Saturday 11am', byName: expect.any(String) });
    expect((await ctx.owner.patch(`/api/enquiries/${id}`).send({ status: 'converted' })).status).toBe(400);

    const done = await ctx.owner.post(`/api/enquiries/${id}/convert`).send({});
    expect(done.status).toBe(200);
    expect(done.body.data.enquiry.status).toBe('converted');
    const resident = (await ctx.owner.get(`/api/residents/${done.body.data.residentId}`)).body.data.resident;
    expect(resident).toMatchObject({ fullName: 'Rohan Mehta', phone: '9876501234', email: 'rohan@example.com' });
    expect((await ctx.owner.post(`/api/enquiries/${id}/convert`).send({})).status).toBe(409);
  });

  it('records why a lead was lost and filters by status', async () => {
    const ctx = await setup();
    const id = (await ctx.owner.post('/api/enquiries').send({ propertyId: ctx.property.id, ...lead() })).body.data.enquiry.id;
    await ctx.owner.patch(`/api/enquiries/${id}`).send({ status: 'lost', lostReason: 'Found a cheaper place' });
    expect((await ctx.owner.get('/api/enquiries?status=lost')).body.data.items[0]).toMatchObject({ lostReason: 'Found a cheaper place' });
    expect((await ctx.owner.get('/api/enquiries?status=new')).body.data.items).toHaveLength(0);
    expect((await ctx.owner.get('/api/enquiries?q=9876')).body.data.items).toHaveLength(1);
  });

  it('keeps leads inside their own property and role', async () => {
    const ctx = await setup();
    const id = (await ctx.owner.post('/api/enquiries').send({ propertyId: ctx.property.id, ...lead() })).body.data.enquiry.id;
    const stranger = await registerOwner();
    expect((await stranger.get('/api/enquiries')).body.data.items).toHaveLength(0);
    expect((await stranger.patch(`/api/enquiries/${id}`).send({ status: 'contacted' })).status).toBe(404);
    const maintenance = await createStaff('maintenance', ctx.property.id);
    expect((await maintenance.get('/api/enquiries')).status).toBe(403);
    const blind = await createStaff('warden', ctx.property.id, []);
    expect((await blind.get(`/api/enquiries?propertyId=${ctx.property.id}`)).status).toBe(403);
  });
});

describe('contact form', () => {
  it('stores the message, emails it to the platform owner, and lets the super admin read it', async () => {
    const res = await request(app).post('/api/public/contact').send({ name: 'Asha', email: 'asha@example.com', phone: '9145291452', topic: 'demo', message: 'Could we get a demo for my 40-bed hostel?' });
    expect(res.status).toBe(201);
    expect(outbox.some((m) => m.to === env.CONTACT_EMAIL && /Asha/.test(m.subject))).toBe(true);
    expect((await request(app).post('/api/public/contact').send({ name: 'A', email: 'bad', message: 'short' })).status).toBe(400);

    const boss = new User({ name: 'Boss', email: 'boss@example.com', role: 'superadmin', emailVerified: true });
    boss.password = password;
    await boss.save();
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: 'boss@example.com', password });
    const inbox = (await agent.get('/api/admin/platform/messages')).body.data.items;
    expect(inbox[0]).toMatchObject({ name: 'Asha', topic: 'demo', handled: false });
    expect((await agent.patch(`/api/admin/platform/messages/${inbox[0].id}`).send({ handled: true })).body.data.handled).toBe(true);
  });
});
