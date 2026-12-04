import { z } from 'zod';
import { isValidPhone } from '../utils/phone.js';
import { PROPERTY_TYPES } from '../models/Property.js';
import { isValidGstin } from '../utils/gst.js';
import { nonEmpty, pagination } from './common.js';

const text = (max) => z.string().trim().min(1).max(max);

const address = z
  .object({
    line1: text(200),
    line2: text(200).optional(),
    city: text(100),
    state: text(100),
    pincode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9 -]{4,10}$/, 'Pincode must be 4–10 characters'),
    country: z.string().trim().length(2).toUpperCase().optional(),
  })
  .strict();

const contact = z
  .object({
    name: text(100),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s()]{7,20}$/, 'Invalid phone number')
      .refine(isValidPhone, 'Enter a valid phone number'),
    email: z.string().trim().toLowerCase().email().max(254).optional(),
  })
  .strict();

const settings = z
  .object({
    currency: z.string().trim().length(3).toUpperCase(),
    billingDay: z.number().int().min(1).max(28),
    gracePeriodDays: z.number().int().min(0).max(60),
    lateFeePercent: z.number().min(0).max(100),
  })
  .partial()
  .strict();

const blank = (schema) => z.union([z.literal(''), schema]);
const gstin = blank(z.string().trim().toUpperCase().refine(isValidGstin, 'Not a valid GSTIN. Check every character, the last one is a check digit'));

const billing = z
  .object({
    legalName: z.string().trim().max(150),
    gstin,
    pan: blank(z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'Not a valid PAN')),
    gstTreatment: z.enum(['exempt', 'taxable']),
    gstRatePercent: z.number().min(0).max(28),
    sacCode: blank(z.string().trim().regex(/^\d{4,8}$/, 'SAC is 4 to 8 digits')),
    bank: z
      .object({
        accountName: z.string().trim().max(100),
        accountNumber: blank(z.string().trim().regex(/^\d{6,24}$/, 'Account number is digits only')),
        ifsc: blank(z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Not a valid IFSC')),
        bankName: z.string().trim().max(100),
        upiId: blank(z.string().trim().regex(/^[\w.-]{2,}@[A-Za-z]{2,}$/, 'Not a valid UPI id')),
      })
      .partial()
      .strict(),
    terms: z.string().trim().max(600),
    signatory: z.string().trim().max(100),
  })
  .partial()
  .strict(); // the invoice falls back to a Bill of Supply unless a valid GSTIN and a rate above 0 are both set

const listing = z.object({ enabled: z.boolean(), about: z.string().trim().max(800) }).partial().strict();

const facilities = z
  .array(z.string().trim().toLowerCase().min(1).max(30))
  .max(30)
  .transform((list) => [...new Set(list)]);

const fields = {
  name: z.string().trim().min(2).max(100),
  type: z.enum(PROPERTY_TYPES),
  address,
  contact,
  facilities,
  settings,
};

export const createPropertySchema = z
  .object({ ...fields, type: fields.type.optional(), contact: contact.optional(), facilities: facilities.optional(), settings: settings.optional() })
  .strict();

export const updatePropertySchema = z
  .object({ ...fields, address: address.partial(), contact: contact.partial(), billing, listing })
  .partial()
  .strict()
  .refine(...nonEmpty);

export const listPropertiesQuery = z.object(pagination).strict();
