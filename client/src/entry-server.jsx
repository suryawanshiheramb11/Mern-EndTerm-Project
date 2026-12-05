// Build-time only: draws the public pages to HTML so crawlers that never run JavaScript (most AI crawlers) still read the
// real page. The browser then replaces it with the live app. Nothing here runs in production requests.
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import Landing, { FAQ as HOME_FAQ, FEATURES, TYPES } from './pages/Landing.jsx';
import Pricing, { FAQ as PRICING_FAQ, INCLUDED } from './pages/Pricing.jsx';
import Contact from './pages/site/Contact.jsx';
import Terms from './pages/site/Terms.jsx';
import { PRICING } from './lib/pricing.js';
import { CONTACT } from './lib/site.js';
import { PAGES, SITE } from './seo/meta.js';

export const paths = Object.keys(PAGES);

export const render = (url) => {
  const queryClient = new QueryClient();
  return renderToString(
    <QueryClientProvider client={queryClient}>
      <StaticRouter location={url}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/terms" element={<Terms />} />
          </Routes>
        </AuthProvider>
      </StaticRouter>
    </QueryClientProvider>,
  );
};

// Everything the script needs to write the head, the sitemap and llms.txt, from the same data the pages use.
export const facts = () => ({
  SITE,
  PAGES,
  CONTACT,
  PRICING,
  features: FEATURES.map((f) => ({ name: f.title, text: f.body })),
  propertyTypes: TYPES.map((t) => ({ name: t.name, text: t.body })),
  included: INCLUDED,
  homeFaq: HOME_FAQ,
  pricingFaq: PRICING_FAQ,
});
