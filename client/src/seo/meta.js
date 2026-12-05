// What each public page is about, in one place: used for the tab title and description while people browse, for the
// HTML written at build time (so crawlers that never run JavaScript still read it), for the sitemap and for llms.txt.
export const SITE = Object.freeze({
  name: 'StayOS',
  tagline: 'Run your PG. Not the paperwork.',
  locale: 'en_IN',
  // Where the site really lives. Set SITE_URL (for example https://stayos.in) once there is a custom domain.
  defaultUrl: 'https://stayos-nine.vercel.app',
});

export const PAGES = Object.freeze({
  '/': {
    title: 'StayOS: PG and hostel management software with rent, receipts and a student portal',
    description: 'StayOS runs your PG, hostel or co-living space: beds and rooms, monthly rent, numbered receipts, deposits and refunds, complaints and a student portal. 14-day free trial, then ₹19 per bed a month.',
    changefreq: 'weekly',
    priority: 1,
  },
  '/pricing': {
    title: 'Pricing: ₹19 per bed a month, 14-day free trial | StayOS',
    description: 'One simple price for PG and hostel management software: ₹19 per bed per month after a 14-day free trial. No tiers, and no charge for wardens, staff or students.',
    changefreq: 'monthly',
    priority: 0.9,
  },
  '/contact': {
    title: 'Contact StayOS: book a demo or ask a question',
    description: 'Talk to the StayOS team about managing your PG or hostel. Book a demo, ask about pricing, get support, or ask us to customise StayOS for your property.',
    changefreq: 'yearly',
    priority: 0.6,
  },
  '/terms': {
    title: 'Terms of Service | StayOS',
    description: 'The terms for using StayOS: accounts, payments and fees, data and privacy, acceptable use, and how either side can end the agreement.',
    changefreq: 'yearly',
    priority: 0.3,
  },
});

export const isPublicPage = (path) => Object.hasOwn(PAGES, path);
