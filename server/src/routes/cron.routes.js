import crypto from 'node:crypto';
import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { runDailyJobs } from '../jobs/index.js';

// Called once a day by the host's scheduler (vercel.json "crons"). A serverless host has no process that stays up to run timers.
const router = Router();

const same = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

router.get('/daily', asyncHandler(async (req, res) => {
  if (!env.CRON_SECRET) throw new ApiError(503, 'Scheduled jobs are not configured (CRON_SECRET is not set)');
  const given = (req.get('authorization') ?? '').replace(/^Bearer /, '');
  if (!given || !same(given, env.CRON_SECRET)) throw ApiError.unauthorized('Invalid cron credentials');
  ApiResponse.send(res, { results: await runDailyJobs() }, 'Daily jobs done');
}));

export default router;
