import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { isPublicPage, PAGES, SITE } from './meta.js';

const setMeta = (selector, attrs) => {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
};

/**
 * Keeps the tab title, description, canonical address and robots hint right as people move around the app. Public pages
 * are indexable; everything behind a sign-in (and the sign-in screens themselves) asks search engines to stay out.
 */
export default function RouteSeo() {
  const { pathname } = useLocation();
  useEffect(() => {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    const origin = window.location.origin;
    if (isPublicPage(path)) {
      const { title, description } = PAGES[path];
      document.title = title;
      setMeta('meta[name="description"]', { name: 'description', content: description });
      setMeta('meta[name="robots"]', { name: 'robots', content: 'index, follow, max-image-preview:large, max-snippet:-1' });
      setMeta('link[rel="canonical"]', { rel: 'canonical', href: `${origin}${path === '/' ? '/' : path}` });
      setMeta('meta[property="og:title"]', { property: 'og:title', content: title });
      setMeta('meta[property="og:description"]', { property: 'og:description', content: description });
      setMeta('meta[property="og:url"]', { property: 'og:url', content: `${origin}${path === '/' ? '/' : path}` });
    } else {
      document.title = `${SITE.name}`;
      setMeta('meta[name="robots"]', { name: 'robots', content: 'noindex, nofollow' });
      document.head.querySelector('link[rel="canonical"]')?.remove();
    }
  }, [pathname]);
  return null;
}
