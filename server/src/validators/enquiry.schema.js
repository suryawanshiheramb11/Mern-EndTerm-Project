import { z } from 'zod';
import { ENQUIRY_INTERESTS, ENQUIRY_SOURCES, ENQUIRY_STATUSES } from '../models/Enquiry.js';
import { isValidPhone } from '../utils/phone.js';
import { dateOnly, objectId, pagination } from './common.js';

const phone = z.string().trim().regex(/^[0-9+\-\s()]{7,20}$/, 'Enter a valid phone number').refine(isValidPhone, 'Enter a valid phone number, e.g. 98765 43210 or +1 415 555 2671');
const base = {
  name: z.string().trim().min(2, 'Please enter your name').max(100),
  phone,
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(254),
  interest: z.enum(ENQUIRY_INTERESTS),
  moveInDate: dateOnly,
  budgetRupees: z.number().min(0).max(1_000_000),
  message: z.string().trim().max(1000),
};

// What the public page sends. `website` is a honeypot that real visitors never fill in.
export const publicEnquirySchema = z
  .object({ ...base, email: base.email.optional(), interest: base.interest.optional(), moveInDate: base.moveInDate.optional(), budgetRupees: base.budgetRupees.optional(), message: base.message.optional(), website: z.string().max(0).optional() })
  .strict();

export const staffEnquirySchema = z
  .object({ propertyId: objectId, ...base, source: z.enum(ENQUIRY_SOURCES), email: base.email.optional(), interest: base.interest.optional(), moveInDate: base.moveInDate.optional(), budgetRupees: base.budgetRupees.optional(), message: base.message.optional() })
  .partial({ source: true })
  .strict();

export const updateEnquirySchema = z
  .object({
    status: z.enum(ENQUIRY_STATUSES),
    followUpAt: z.union([dateOnly, z.null()]),
    lostReason: z.string().trim().max(200),
    note: z.string().trim().min(1).max(500),
  })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, 'No fields to update');

export const listEnquiriesQuery = z
  .object({ ...pagination, propertyId: objectId.optional(), status: z.enum(ENQUIRY_STATUSES).optional(), q: z.string().trim().min(1).max(100).optional(), due: z.enum(['1']).optional() })
  .strict();

export const contactSchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your name').max(100),
    email: base.email,
    phone: phone.optional(),
    topic: z.enum(['demo', 'pricing', 'support', 'other']).optional(),
    message: z.string().trim().min(10, 'Please write at least a few words').max(2000),
    website: z.string().max(0).optional(), // honeypot
  })
  .strict();

export const convertSchema = z.object({ email: base.email.optional() }).strict();
