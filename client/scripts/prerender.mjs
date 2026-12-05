// After `vite build` and `vite build --ssr`: writes real HTML for each public page, plus robots.txt, sitemap.xml and llms.txt.
// Run by `npm run build`. SITE_URL sets the public address (a custom domain once there is one).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const { render, facts } = await import(pathToFileURL(path.join(ROOT, 'dist-ssr/entry-server.js')).href);
const F = facts();
const origin = (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : F.SITE.defaultUrl)).replace(/\/+$/, '');
const abs = (p) => `${origin}${p === '/' ? '/' : p}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const ld = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const today = new Date().toISOString().slice(0, 10);
const price = F.PRICING.perBedPerMonthRupees;

/* ---------- structured data ---------- */
const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${origin}/#org`,
  name: F.SITE.name,
  url: origin,
  logo: `${origin}/icon-512.png`,
  email: F.CONTACT.email,
  telephone: F.CONTACT.phoneDisplay,
  contactPoint: [{ '@type': 'ContactPoint', contactType: 'sales and support', telephone: F.CONTACT.phoneDisplay, email: F.CONTACT.email, areaServed: 'IN', availableLanguage: ['en', 'hi'] }],
};
const website = { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${origin}/#site`, url: origin, name: F.SITE.name, description: F.PAGES['/'].description, inLanguage: 'en-IN', publisher: { '@id': `${origin}/#org` } };
const software = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  '@id': `${origin}/#software`,
  name: F.SITE.name,
  applicationCategory: 'BusinessApplication',
  applicationSubCategory: 'Property management software for PGs, hostels and co-living',
  operatingSystem: 'Web browser (any phone or computer)',
  url: origin,
  description: F.PAGES['/'].description,
  featureList: F.features.map((f) => f.name),
  offers: {
    '@type': 'Offer',
    price: String(price),
    priceCurrency: 'INR',
    description: `${F.PRICING.trialDays}-day free trial, then ₹${price} per bed per month. No charge for wardens, staff or students.`,
    priceSpecification: { '@type': 'UnitPriceSpecification', price: String(price), priceCurrency: 'INR', unitText: 'bed per month' },
    availability: 'https://schema.org/InStock',
  },
  provider: { '@id': `${origin}/#org` },
};
const faqPage = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const breadcrumb = (p, name) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: F.SITE.name, item: abs('/') }, { '@type': 'ListItem', position: 2, name, item: abs(p) }] });
const structured = {
  '/': [organization, website, software, faqPage(F.homeFaq)],
  '/pricing': [organization, software, faqPage(F.pricingFaq), breadcrumb('/pricing', 'Pricing')],
  '/contact': [organization, breadcrumb('/contact', 'Contact')],
  '/terms': [organization, breadcrumb('/terms', 'Terms of Service')],
};

/* ---------- head + body for one page ---------- */
const template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const og = `${origin}/og-image.png`;
const headFor = (p) => {
  const { title, description } = F.PAGES[p];
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />',
    `<link rel="canonical" href="${abs(p)}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${F.SITE.name}" />`,
    `<meta property="og:locale" content="${F.SITE.locale}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${abs(p)}" />`,
    `<meta property="og:image" content="${og}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${F.SITE.name}: ${esc(F.SITE.tagline)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${og}" />`,
    ...structured[p].map(ld),
  ].join('\n    ');
};

for (const p of Object.keys(F.PAGES)) {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta name="description"[^>]*>\s*/i, '')
    .replace('</head>', `    ${headFor(p)}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${render(p)}</div>`);
  const out = p === '/' ? path.join(DIST, 'index.html') : path.join(DIST, p.slice(1), 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log(`prerendered ${p.padEnd(9)} ${(html.length / 1024).toFixed(0)} kB`);
}

/* ---------- robots.txt: search engines and AI assistants are welcome on the public site, not in the app ---------- */
const AI_AGENTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'Bingbot', 'DuckAssistBot', 'MistralAI-User', 'cohere-ai', 'Meta-ExternalAgent', 'CCBot', 'YouBot'];
const PRIVATE = ['/api/', '/admin', '/owner', '/warden', '/student', '/maintenance', '/security', '/approve-leave', '/reset-password', '/verify-email', '/change-password', '/forbidden'];
const rules = ['Allow: /', ...PRIVATE.map((d) => `Disallow: ${d}`)].join('\n');
fs.writeFileSync(path.join(DIST, 'robots.txt'), `# StayOS: public pages are open to search engines and AI assistants. The signed-in app and the API are not.
User-agent: *
${rules}

${AI_AGENTS.map((a) => `User-agent: ${a}\n${rules}`).join('\n\n')}

Sitemap: ${origin}/sitemap.xml
`);

/* ---------- sitemap.xml ---------- */
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.entries(F.PAGES).map(([p, m]) => `  <url>\n    <loc>${abs(p)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${m.changefreq}</changefreq>\n    <priority>${m.priority}</priority>\n  </url>`).join('\n')}
</urlset>
`);

/* ---------- llms.txt: a plain-language briefing for AI assistants ---------- */
const bullets = (rows) => rows.map((r) => `- ${r}`).join('\n');
fs.writeFileSync(path.join(DIST, 'llms.txt'), `# StayOS

> ${F.PAGES['/'].description}

StayOS is web software for owners and managers of PGs (paying guest accommodation), hostels, co-living spaces and rental rooms in India. It replaces notebooks and spreadsheets with one system for beds, rent, receipts, deposits, complaints and the people who live and work in the property. Students use it from any phone browser; no app install is needed.

## Who it is for
${bullets(F.propertyTypes.map((t) => `${t.name}: ${t.text}`))}
- Roles: owner, warden, maintenance staff, security guard and student. Each person sees only what their role and the owner's settings allow, enforced on the server.

## What it does
${bullets(F.features.map((f) => `${f.name}: ${f.text}`))}

## Pricing
- ${F.PRICING.trialDays}-day free trial with the complete software.
- Then ₹${price} per bed per month. No tiers; wardens, maintenance staff and students cost nothing extra.
- Online rent payments through the payment gateway carry a ${F.PRICING.onlineCommissionPercent}% commission. Cash, UPI or bank payments the owner records carry none.
- Included: ${F.included.join('; ')}.

## Frequently asked questions
${F.homeFaq.map(([q, a]) => `### ${q}\n${a}`).join('\n\n')}

## Pages
- [Home](${abs('/')}): what StayOS is and how it works
- [Pricing](${abs('/pricing')}): the price and the free trial
- [Contact](${abs('/contact')}): book a demo, ask about pricing, get support or ask for customisation
- [Terms of Service](${abs('/terms')})

## Contact
- Email: ${F.CONTACT.email}
- Phone and WhatsApp: ${F.CONTACT.phoneDisplay}
- StayOS can also be customised for a property's own rules (rent dates, late fees, meal plans, reports). Ask through the contact page.
`);
console.log(`wrote robots.txt, sitemap.xml, llms.txt for ${origin}`);
