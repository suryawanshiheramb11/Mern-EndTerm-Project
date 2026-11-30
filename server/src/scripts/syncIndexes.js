import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { readdirSync } from 'node:fs';

/*
 * Brings the database's indexes in line with the models: builds the new ones and DROPS any index the
 * models no longer declare (for example the old global unique receipt number, now per property).
 * Run once after deploying a version that changes indexes: npm run db:sync-indexes
 * Note: it also drops indexes you created by hand in Atlas, so add those to the models first.
 */
for (const file of readdirSync(new URL('../models/', import.meta.url))) await import(`../models/${file}`);
await mongoose.connect(env.MONGO_URI);
for (const model of Object.values(mongoose.models)) {
  const dropped = await model.syncIndexes();
  console.log(`${model.modelName.padEnd(14)} ${dropped.length ? `dropped: ${dropped.join(', ')}` : 'ok'}`);
}
await mongoose.disconnect();
