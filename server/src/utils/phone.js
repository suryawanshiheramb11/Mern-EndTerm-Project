import { parsePhoneNumberFromString } from 'libphonenumber-js/min';

/**
 * True when `value` is a real phone number: the right number of digits for its country, a valid area/prefix.
 * Numbers without a country code are read as Indian (a 10-digit mobile starts 6-9); anything else needs +<country code>.
 */
export const isValidPhone = (value) => {
  const parsed = parsePhoneNumberFromString(String(value ?? ''), 'IN');
  return Boolean(parsed?.isValid());
};
