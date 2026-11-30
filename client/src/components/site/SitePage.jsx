import { SiteFooter, SiteHeader } from './SiteChrome.jsx';

/** Frame for public pages that are not the landing page: the site header and footer around a centred column. */
export default function SitePage({ children, width = 'max-w-5xl' }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <SiteHeader />
      <main className={`mx-auto ${width} px-4 py-12 sm:px-6 sm:py-16`}>{children}</main>
      <SiteFooter />
    </div>
  );
}
