import { z } from 'zod';
import { isValidPhone } from '../utils/phone.js';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../models/LeaveRequest.js';
import { objectId, pagination } from './common.js';

const instant = z.string().datetime({ offset: true, message: 'Use a full date and time' }).transform((s) => new Date(s));

export const createLeaveSchema = z
  .object({
    type: z.enum(LEAVE_TYPES),
    fromAt: instant,
    toAt: instant,
    reason: z.string().trim().min(3, 'Please give a reason').max(500),
    destination: z.string().trim().max(200).optional(),
    contactPhone: z.string().trim().regex(/^[0-9+\-\s()]{7,20}$/, 'Invalid phone number').refine(isValidPhone, 'Enter a valid phone number').optional(),
  })
  .strict();

export const decisionSchema = z.object({ decision: z.enum(['approve', 'reject']), note: z.string().trim().max(300).optional() }).strict();
export const tokenParams = z.object({ token: z.string().regex(/^[0-9a-f]{64}$/, 'Invalid link') });
export const leaveParams = z.object({ id: objectId });

export const listLeavesQuery = z.object({
  propertyId: objectId.optional(),
  status: z.enum(LEAVE_STATUSES).optional(),
  // 'active' = what the gate cares about: approved, or out and not yet back.
  view: z.enum(['pending', 'gate', 'all']).default('all'),
  ...pagination,
});
