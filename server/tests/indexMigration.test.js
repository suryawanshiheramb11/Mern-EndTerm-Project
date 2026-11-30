import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { ensureIndexes } from '../src/config/db.js';
import { Stay } from '../src/models/Stay.js';

beforeAll(() => mongoose.connect(env.MONGO_URI));
afterAll(() => mongoose.disconnect());

// A database built by an older version already holds indexes under the same names. Building the new set on top
// of it must not fail, or the whole API would refuse to start after a deploy.
describe('upgrading a database that has the old indexes', () => {
  it('builds the new indexes next to the legacy ones without an error', async () => {
    await Stay.collection.dropIndexes().catch(() => {});
    // The way the old release created them.
    await Stay.collection.createIndex({ bed: 1 }, { name: 'uniq_active_stay_per_bed', unique: true, partialFilterExpression: { status: 'active' } });
    await Stay.collection.createIndex({ resident: 1 }, { name: 'uniq_active_stay_per_resident', unique: true, partialFilterExpression: { status: 'active' } });
    await expect(ensureIndexes()).resolves.toBeDefined();
    const names = (await Stay.collection.indexes()).map((i) => i.name);
    expect(names).toEqual(expect.arrayContaining(['uniq_active_stay_per_bed', 'uniq_active_stay_per_bed_in_property', 'uniq_active_stay_per_resident_in_property']));
  });
});
