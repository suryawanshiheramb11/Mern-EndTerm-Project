import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { runChargeGeneration } from './chargeGeneration.js';
import { runOverdueReconcile } from './overdueReconcile.js';
import { runRentReminders } from './rentReminders.js';
import { runUpcomingEvents } from './upcomingEvents.js';

export const JOBS = Object.freeze({
  // First, so rent due and overdue checks below see this month's charges.
  chargeGeneration: runChargeGeneration,
  rentReminders: runRentReminders,
  overdueReconcile: runOverdueReconcile,
  upcomingEvents: runUpcomingEvents,
});

export const runJob = (name, options) => JOBS[name](options);

/**
 * Lets every app instance run the scheduler while each daily job still runs once: the first instance to
 * insert the (job, day) row wins and the rest skip it. Rows expire after a week.
 */
export const claimRun = async (name, now = new Date()) => {
  const col = mongoose.connection.collection('joblocks');
  await col.createIndex({ at: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });
  try {
    await col.insertOne({ _id: `${name}:${now.toISOString().slice(0, 10)}`, at: now, host: process.env.HOSTNAME ?? process.pid });
    return true;
  } catch (err) {
    if (err?.code === 11000) return false;
    throw err;
  }
};

const DAY_MS = 24 * 60 * 60 * 1000;
// 02:00 IST is 20:30 UTC the previous day.
const msUntilNextRun = (now = new Date()) => {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 20, 30));
  if (next <= now) next.setTime(next.getTime() + DAY_MS);
  return next - now;
};

/**
 * Daily scheduler, started only when ENABLE_CRON=true. It is a plain timer so no cron package is
 * needed; to move to node-cron or an external scheduler, call runJob(name) from that instead.
 * Any number of instances may enable it: claimRun makes each job run once per day.
 */
/** Runs every daily job once for today (each is claimed, so a retried call cannot send reminders twice). */
export const runDailyJobs = async () => {
  const results = {};
  for (const name of Object.keys(JOBS)) {
    try {
      results[name] = (await claimRun(name)) ? await runJob(name) : 'already ran today';
    } catch (err) {
      logger.error(`Job ${name} failed`, err);
      results[name] = `failed: ${err.message}`;
    }
  }
  return results;
};

export const startScheduler = () => {
  if (!env.ENABLE_CRON) return null;
  let timer;
  const tick = async () => {
    for (const name of Object.keys(JOBS)) {
      try {
        if (!(await claimRun(name))) {
          logger.info(`Job ${name} already ran on another instance`);
          continue;
        }
        logger.info(`Job ${name}`, JSON.stringify(await runJob(name)));
      } catch (err) {
        logger.error(`Job ${name} failed`, err);
      }
    }
    timer = setTimeout(tick, msUntilNextRun()).unref();
  };
  timer = setTimeout(tick, msUntilNextRun()).unref();
  logger.info('Daily jobs scheduled');
  return () => clearTimeout(timer);
};
