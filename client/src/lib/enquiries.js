export const STATUS = {
  new: { label: 'New', tone: 'bg-blue-50 text-blue-700' },
  contacted: { label: 'Contacted', tone: 'bg-amber-50 text-amber-800' },
  visit_scheduled: { label: 'Visit planned', tone: 'bg-indigo-50 text-indigo-700' },
  converted: { label: 'Joined', tone: 'bg-green-50 text-green-700' },
  lost: { label: 'Lost', tone: 'bg-slate-100 text-slate-600' },
};
export const INTEREST = { any: 'Any bed', single: 'Single sharing', double: 'Double sharing', triple: 'Triple sharing', dorm: 'Dormitory' };
export const SOURCE = { website: 'Website', walk_in: 'Walk-in', phone: 'Phone call', referral: 'Referral', other: 'Other' };

const digits = (phone) => String(phone).replace(/\D/g, '');
export const telLink = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const whatsappLink = (phone, text) => {
  const d = digits(phone);
  return `https://wa.me/${d.length === 10 ? `91${d}` : d}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
};
export const publicLink = (propertyId) => `${window.location.origin}/enquire/${propertyId}`;
