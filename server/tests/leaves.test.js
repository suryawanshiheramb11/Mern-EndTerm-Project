import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { ensureIndexes } from '../src/config/db.js';
import { outbox } from '../src/services/emailTransport.js';
import { createStaff, registerOwner, wipeAll, world } from './helpers.js';

beforeAll(async () => {
  await mongoose.connect(env.MONGO_URI);
  await ensureIndexes();
});
afterAll(() => mongoose.disconnect());
beforeEach(async () => {
  await wipeAll();
  outbox.length = 0;
});

const HOUR = 3600 * 1000;
const iso = (hours) => new Date(Date.now() + hours * HOUR).toISOString();
const lateEntry = (extra = {}) => ({ type: 'late_entry', fromAt: iso(1), toAt: iso(4), reason: 'Train arrives at 11:40 pm', ...extra });
const trip = (extra = {}) => ({ type: 'leave', fromAt: iso(2), toAt: iso(50), reason: 'Going home for the weekend', destination: 'Pune', ...extra });
const linkToken = (to) => outbox.findLast((m) => m.to === to)?.text.match(/approve-leave\?token=([0-9a-f]{64})/)?.[1];

const setup = async () => {
  const ctx = await world();
  const warden = await createStaff('warden', ctx.property.id);
  const guard = await createStaff('security', ctx.property.id);
  return { ...ctx, warden, guard };
};

describe('late entry and leave', () => {
  it('emails the approvers a link that approves without signing in, once', async () => {
    const ctx = await setup();
    const res = await ctx.student.post('/api/leaves').send(lateEntry());
    expect(res.status).toBe(201);
    expect(res.body.data.leave).toMatchObject({ type: 'late_entry', status: 'pending' });
    expect(JSON.stringify(res.body)).not.toMatch(/approvalToken/);

    const token = linkToken(ctx.warden.user.email);
    expect(token).toBeDefined();
    expect(linkToken(ctx.owner.email)).toBe(token); // the owner is told too

    const peek = await request(app).get(`/api/leaves/approval/${token}`);
    expect(peek.body.data.leave).toMatchObject({ type: 'late_entry', status: 'pending', reason: 'Train arrives at 11:40 pm' });

    const approved = await request(app).post(`/api/leaves/approval/${token}`).send({ decision: 'approve', note: 'Be quiet at the gate' });
    expect(approved.status).toBe(200);
    expect(approved.body.data.leave).toMatchObject({ status: 'approved', decidedVia: 'link' });

    expect((await request(app).post(`/api/leaves/approval/${token}`).send({ decision: 'reject' })).status).toBe(409); // single use
    expect((await request(app).get(`/api/leaves/approval/${token}`)).status).toBe(404);

    const mine = (await ctx.student.get('/api/leaves/mine')).body.data.items;
    expect(mine[0]).toMatchObject({ status: 'approved', decisionNote: 'Be quiet at the gate' });
    const notes = (await ctx.student.get('/api/me/notifications')).body.data.items;
    expect(notes.map((n) => n.type)).toContain('leave_decided');
  });

  it('lets a warden decide in the app and the guard record who goes out and comes back', async () => {
    const ctx = await setup();
    const id = (await ctx.student.post('/api/leaves').send(trip())).body.data.leave.id;

    const pending = (await ctx.warden.get('/api/leaves?view=pending')).body.data.items;
    expect(pending[0]).toMatchObject({ id, resident: { fullName: ctx.resident.fullName } });
    expect((await ctx.guard.get('/api/leaves?view=gate')).body.data.items).toHaveLength(0); // not approved yet

    expect((await ctx.guard.post(`/api/leaves/${id}/decision`).send({ decision: 'approve' })).status).toBe(403); // guards cannot approve
    expect((await ctx.warden.post(`/api/leaves/${id}/decision`).send({ decision: 'approve' })).body.data.leave.status).toBe('approved');
    expect((await ctx.warden.post(`/api/leaves/${id}/decision`).send({ decision: 'reject' })).status).toBe(409);

    expect((await ctx.guard.get('/api/leaves?view=gate')).body.data.items.map((l) => l.id)).toEqual([id]);
    expect((await ctx.guard.post(`/api/leaves/${id}/in`).send()).status).toBe(409); // cannot return before leaving
    expect((await ctx.guard.post(`/api/leaves/${id}/out`).send()).body.data.leave).toMatchObject({ status: 'out' });
    expect((await ctx.guard.post(`/api/leaves/${id}/in`).send()).body.data.leave).toMatchObject({ status: 'returned' });
  });

  it('admits an approved late entry straight to returned', async () => {
    const ctx = await setup();
    const id = (await ctx.student.post('/api/leaves').send(lateEntry())).body.data.leave.id;
    await ctx.warden.post(`/api/leaves/${id}/decision`).send({ decision: 'approve' });
    expect((await ctx.guard.post(`/api/leaves/${id}/out`).send()).status).toBe(409);
    expect((await ctx.guard.post(`/api/leaves/${id}/in`).send()).body.data.leave.status).toBe('returned');
  });

  it('validates times, roles, cancellation and tenant scope', async () => {
    const ctx = await setup();
    expect((await ctx.student.post('/api/leaves').send(lateEntry({ toAt: iso(-5) }))).status).toBe(400);
    expect((await ctx.student.post('/api/leaves').send(trip({ toAt: iso(1) }))).status).toBe(400); // returns before leaving
    expect((await ctx.warden.post('/api/leaves').send(lateEntry())).status).toBe(403);
    expect((await ctx.student.get('/api/leaves')).status).toBe(403);

    const id = (await ctx.student.post('/api/leaves').send(trip())).body.data.leave.id;
    const stranger = await registerOwner();
    expect((await stranger.get('/api/leaves')).body.data.items).toHaveLength(0);
    expect((await stranger.post(`/api/leaves/${id}/decision`).send({ decision: 'approve' })).status).toBe(404);

    expect((await ctx.student.post(`/api/leaves/${id}/cancel`).send()).body.data.leave.status).toBe('cancelled');
    expect((await ctx.warden.post(`/api/leaves/${id}/decision`).send({ decision: 'approve' })).status).toBe(409);
  });

  it('lets an owner give a guard access only to the gate', async () => {
    const ctx = await setup();
    expect((await ctx.guard.get('/api/residents')).status).toBe(403);
    expect((await ctx.guard.get('/api/rent-charges')).status).toBe(403);
    expect((await ctx.guard.get('/api/leaves')).status).toBe(200);
  });
});
