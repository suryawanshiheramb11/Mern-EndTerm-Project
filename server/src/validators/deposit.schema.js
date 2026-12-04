import { z } from 'zod';
import { dateOnly } from './common.js';

export const receiveDepositSchema = z
  .object({
    method: z.enum(['cash', 'upi', 'bank', 'card', 'other']),
    reference: z.string().trim().max(100).optional(),
    receivedAt: dateOnly.optional(),
  })
  .strict();
