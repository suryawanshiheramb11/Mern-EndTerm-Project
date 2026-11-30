const DEFAULT_COUNTRY_CODE = '91';

/** Digits only, with the default country code added to bare 10-digit numbers. Null if it can't be a phone number. */
export const normalizePhone = (raw) => {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length === 10) return DEFAULT_COUNTRY_CODE + digits;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
};

export const inviteLink = (token) => `${window.location.origin}/reset-password?token=${token}`;

/** WhatsApp and SMS deep links that open the sender's own app with the invite pre-written. */
export const phoneInviteLinks = (phone, message) => {
  const number = normalizePhone(phone);
  if (!number) return null;
  return {
    whatsapp: `https://wa.me/${number}?text=${encodeURIComponent(message)}`,
    sms: `sms:+${number}?&body=${encodeURIComponent(message)}`,
  };
};
