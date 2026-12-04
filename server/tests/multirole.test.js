import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { ensureIndexes } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { addResident, checkIn, makeProperty, password, registerOwner, wipeAll } from './helpers.js';

beforeAll(async () => {
  await mongoose.connect(env.MONGO_URI);
  await ensureIndexes();
});
afterAll(() => mongoose.disconnect());
beforeEach(wipeAll);

const withProperty = async () => {
  const owner = await registerOwner();
  const made = await makeProperty(owner, { beds: 3 });
  return { owner, ...made };
};

describe('one login, two roles', () => {
  it('links a resident to an existing owner account instead of "user already exists", and lets them switch to the resident view', async () => {
    // Priya owns her own PG and is a verified user.
    const priya = await registerOwner('Priya Owner');
    await User.updateOne({ email: priya.email }, { emailVerified: true });
    const priyaMe = (await priya.get('/api/auth/me')).body.data.user;
    expect(priyaMe.hasResidentProfile).toBe(false);

    // Another owner adds Priya as a resident at their PG, using the same email.
    const other = await withProperty();
    const resident = await addResident(other.owner, other.property.id, { email: priyaMe.email });
    const invite = await other.owner.post(`/api/residents/${resident.id}/invite`);
    expect(invite.status).toBe(201);
    expect(invite.body.data.linked).toBe(true);
    expect(invite.body.data.inviteToken).toBeNull();
    expect(await User.countDocuments({ email: priyaMe.email })).toBe(1); // no second account
    expect((await User.findOne({ email: priyaMe.email })).role).toBe('owner'); // still an owner

    await checkIn(other.owner, resident.id, other.beds[0].id);

    // Her normal view is unchanged and now offers the resident view.
    const me = (await priya.get('/api/auth/me')).body.data.user;
    expect(me).toMatchObject({ role: 'owner', hasResidentProfile: true });

    // In resident view she sees only her own stay, with student permissions.
    const asStudent = await priya.get('/api/rent-charges').set('x-act-as', 'student');
    expect(asStudent.status).toBe(200);
    expect((await priya.get('/api/auth/me').set('x-act-as', 'student')).body.data.user.actingAs).toBe('student');
    expect((await priya.get('/api/stays').set('x-act-as', 'student')).status).toBe(403); // staff-only route
    // The switch never changes who she is in the database.
    expect((await User.findOne({ email: priyaMe.email })).role).toBe('owner');
    // Account settings are not changeable from the resident view.
    expect((await priya.post('/api/auth/change-password').set('x-act-as', 'student').send({ currentPassword: password, newPassword: 'Another1Pass' })).status).toBe(403);
  });

  it('refuses the resident view to someone who is not a resident anywhere', async () => {
    const lone = await registerOwner('Lone Owner');
    expect((await lone.get('/api/rent-charges').set('x-act-as', 'student')).status).toBe(403);
  });

  it('will not link an account whose email was never verified', async () => {
    const stranger = await registerOwner('Unverified Owner');
    const email = (await stranger.get('/api/auth/me')).body.data.user.email;
    const other = await withProperty();
    const resident = await addResident(other.owner, other.property.id, { email });
    const res = await other.owner.post(`/api/residents/${resident.id}/invite`);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/not verified/);
  });
});
