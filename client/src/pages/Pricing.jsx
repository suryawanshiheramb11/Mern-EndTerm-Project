import { Link } from 'react-router-dom';
import Glyph from '../components/site/Glyph.jsx';
import Reveal from '../components/site/Reveal.jsx';
import { SiteFooter, SiteHeader } from '../components/site/SiteChrome.jsx';
import { PRICING } from '../lib/pricing.js';

// Whole rupees: a flat plan price never shows paise.
const formatINR = (rupees) => `₹${rupees.toLocaleString('en-IN')}`;
const PER_BED = PRICING.perBedPerMonthRupees;
const EXAMPLES = [20, 50, 100, 250];

export const INCLUDED = [
  'Rooms, beds, residents and stays',
  'Rent charges, payments and numbered receipts',
  'Online rent payment for students (UPI and card)',
  'Reminders, overdue alerts and late fees',
  'Check-out, deposits and refunds',
  'Complaints with deadlines and maintenance tasks',
  'Expenses, reports and CSV export',
  'Staff accounts with per-property permissions',
  'Student portal for every resident, at no extra charge',
  'Audit log of sensitive actions',
];

export const FAQ = [
  ['How does the free trial work?', `Try the complete software free for ${PRICING.trialDays} days. After that it is ${formatINR(PER_BED)} per bed per month.`],
  [`What do I get for ${formatINR(PER_BED)} a bed?`, 'The complete software, with every feature listed above. There are no tiers and no features held back.'],
  ['Which beds are counted?', 'Every bed in your active properties that is in use. Retire a bed and it stops being billed. You always pay for the beds you actually have.'],
  ['Do students or staff cost extra?', 'No. Wardens, maintenance staff and students use StayOS at no extra charge.'],
  ['Are there fees on online rent payments?', `Yes. StayOS charges a ${PRICING.onlineCommissionPercent}% commission on each rent payment made online through the payment gateway. Cash, UPI or bank payments that you record yourself carry no commission. See the Terms for the details.`],
  ['Can I pay for several months at once?', 'Yes: 1, 3, 6 or 12 months at a time through Razorpay. The time is added on top of what you have left.'],
];

export default function Pricing() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-10 2xl:px-16 pb-10 pt-14 text-center sm:pt-20">
          <Reveal as="h1" className="mx-auto max-w-3xl text-[2.4rem] font-semibold leading-[1.08] tracking-tight text-slate-900 sm:text-6xl">One simple price: ₹19 a bed.</Reveal>
          <Reveal as="p" delay={80} className="mx-auto mt-5 max-w-2xl text-lg text-slate-600 sm:text-xl">Try it free for {PRICING.trialDays} days. No tiers, no per-user fees. Pay only for the beds you run.</Reveal>
        </section>

        <section className="mx-auto grid max-w-5xl gap-5 px-4 pb-16 sm:px-6 lg:grid-cols-5">
          <Reveal className="rounded-3xl border border-slate-200 bg-white p-7 shadow-card lg:col-span-3 sm:p-9">
            <p className="text-sm font-semibold text-accent-ink">StayOS</p>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="tnum text-5xl font-semibold tracking-tight text-slate-900 sm:text-6xl">{formatINR(PER_BED)}</span>
              <span className="text-slate-600">per bed, per month</span>
            </p>
            <p className="mt-2 text-slate-600">Free for the first {PRICING.trialDays} days, then {formatINR(PER_BED)} per bed a month. Everything below is included.</p>
            <Link to="/register" className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-accent px-6 text-[15px] font-semibold text-onaccent hover:bg-accent-hover">Start your {PRICING.trialDays}-day free trial</Link>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Example monthly costs">
              {EXAMPLES.map((n) => (
                <div key={n} className="rounded-2xl bg-slate-50 px-3 py-3 text-center">
                  <p className="text-xs text-slate-500">{n} beds</p>
                  <p className="tnum mt-1 text-lg font-semibold text-slate-900">{formatINR(n * PER_BED)}</p>
                  <p className="text-[11px] text-slate-500">a month</p>
                </div>
              ))}
            </div>
            <ul className="mt-8 grid gap-3 border-t border-slate-200 pt-8 text-slate-700 sm:grid-cols-2">
              {INCLUDED.map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-sm"><Glyph name="check" className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink" />{t}</li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={100} className="rounded-3xl bg-white p-7 shadow-card sm:p-9 lg:col-span-2">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">Good to know</h2>
            <ul className="mt-5 space-y-4 text-sm text-slate-700">
              {[
                ['Free trial', `${PRICING.trialDays} days with the complete software.`],
                ['Pay per bed', `${formatINR(PER_BED)} per bed per month, for the complete software.`],
                ['Your team and students', 'Wardens, maintenance staff and students are not charged.'],
                ['Online payments', `${PRICING.onlineCommissionPercent}% commission on rent paid online through the gateway. Payments you record yourself have none.`],
              ].map(([t, d]) => (
                <li key={t} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-onaccent"><Glyph name="check" className="h-3.5 w-3.5" /></span>
                  <span><span className="block font-semibold text-slate-900">{t}</span>{d}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        <section className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20">
            <Reveal as="h2" className="text-center text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Pricing questions</Reveal>
            <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group px-5">
                  <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-left font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
                    {q}
                    <Glyph name="plus" className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-45" />
                  </summary>
                  <p className="pb-5 leading-relaxed text-slate-600">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
