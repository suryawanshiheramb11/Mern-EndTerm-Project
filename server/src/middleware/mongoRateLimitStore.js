import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

/*
 * express-rate-limit store kept in MongoDB, so a limit holds across every app instance instead of
 * being counted separately in each one's memory. Rows expire on their own (TTL on resetTime).
 * Fails open: if the database call fails the request is let through rather than blocked.
 */
const COLLECTION = 'ratelimits';
let indexed;

const collection = () => {
  const col = mongoose.connection.collection(COLLECTION);
  indexed ??= col.createIndex({ resetTime: 1 }, { expireAfterSeconds: 0 }).catch(() => { indexed = undefined; });
  return col;
};

export class MongoRateLimitStore {
  constructor(prefix) {
    this.prefix = `${prefix}:`;
    this.windowMs = 15 * 60 * 1000;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  id(key) {
    return this.prefix + key;
  }

  async get(key) {
    try {
      const doc = await collection().findOne({ _id: this.id(key), resetTime: { $gt: new Date() } });
      return doc ? { totalHits: doc.hits, resetTime: doc.resetTime } : undefined;
    } catch (err) {
      logger.error('Rate limit read failed', err.message);
      return undefined;
    }
  }

  async increment(key) {
    const now = new Date();
    const next = new Date(now.getTime() + this.windowMs);
    try {
      // One atomic upsert: start a fresh window if the old one ended, otherwise count on.
      const doc = await collection().findOneAndUpdate(
        { _id: this.id(key) },
        [{ $set: {
          hits: { $cond: [{ $gt: ['$resetTime', now] }, { $add: ['$hits', 1] }, 1] },
          resetTime: { $cond: [{ $gt: ['$resetTime', now] }, '$resetTime', next] },
        } }],
        { upsert: true, returnDocument: 'after' },
      );
      return { totalHits: doc.hits, resetTime: doc.resetTime };
    } catch (err) {
      logger.error('Rate limit update failed; letting the request through', err.message);
      return { totalHits: 1, resetTime: next };
    }
  }

  async decrement(key) {
    try {
      await collection().updateOne({ _id: this.id(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
    } catch (err) {
      logger.error('Rate limit decrement failed', err.message);
    }
  }

  async resetKey(key) {
    try {
      await collection().deleteOne({ _id: this.id(key) });
    } catch (err) {
      logger.error('Rate limit reset failed', err.message);
    }
  }
}
