import { Property } from '../models/Property.js';
import { businessToday } from '../utils/dates.js';
import { periodKeyOfInstant } from '../utils/dates.js';
import { generateForProperty } from '../services/charge.service.js';

/**
 * Creates this month's rent charge for every active stay that does not have one yet, so rent due shows from the 1st
 * without anyone pressing "Generate charges". Safe to run any number of times: existing charges are skipped.
 */
export const runChargeGeneration = async ({ propertyIds, today = businessToday() } = {}) => {
  const ids = propertyIds ?? (await Property.find({ isActive: true }).distinct('_id'));
  const periodKey = periodKeyOfInstant(today);
  const totals = { periodKey, created: 0, skipped: 0 };
  for (const propertyId of ids) {
    const r = await generateForProperty({ propertyId, periodKey, today });
    totals.created += r.created;
    totals.skipped += r.skipped;
  }
  return totals;
};
