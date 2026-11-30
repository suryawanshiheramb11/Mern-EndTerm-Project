import { useState } from 'react';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { Honeypot, inputClass, Labeled } from '../../components/site/FormBits.jsx';
import SitePage from '../../components/site/SitePage.jsx';
import Reveal from '../../components/site/Reveal.jsx';
import { CONTACT } from '../../lib/site.js';
import { sendContactMessage } from '../../services/public.js';

const TOPICS = [['demo', 'Book a demo'], ['pricing', 'Pricing'], ['support', 'Support'], ['other', 'Something else']];

export default function Contact() {
  const [f, setF] = useState({ name: '', email: '', phone: '', topic: 'demo', message: '', website: '' });
  const [state, setState] = useState('idle'); // idle | sending | sent
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setState('sending');
    try {
      await sendContactMessage({ ...f, phone: f.phone || undefined });
      setState('sent');
    } catch (err) {
      setError(err);
      setState('idle');
    }
  };

  return (
    <SitePage>
      <Reveal as="h1" className="text-[2.2rem] font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl">Talk to us</Reveal>
      <Reveal as="p" delay={80} className="mt-4 max-w-2xl text-lg text-slate-600">Want a demo for your hostel, have a question about pricing, or need help? Send a message and we will reply soon.</Reveal>

      <div className="mt-10 grid gap-6 lg:grid-cols-5">
        <Reveal delay={120} className="space-y-3 lg:col-span-2">
          <a href={`tel:+91${CONTACT.phone}`} className="card flex items-center gap-4 p-5 hover:border-slate-300">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-accent-tint text-accent-ink" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>
            </span>
            <span><span className="block text-sm text-slate-500">Call us</span><span className="tnum block text-lg font-semibold text-slate-900">{CONTACT.phoneDisplay}</span></span>
          </a>
          <a href={CONTACT.whatsapp} target="_blank" rel="noreferrer" className="card flex items-center gap-4 p-5 hover:border-slate-300">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-green-50 text-green-700" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z" /></svg>
            </span>
            <span><span className="block text-sm text-slate-500">WhatsApp</span><span className="block text-lg font-semibold text-slate-900">Chat with us</span></span>
          </a>
          <a href={`mailto:${CONTACT.email}`} className="card flex items-center gap-4 p-5 hover:border-slate-300">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-amber-50 text-amber-800" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18v12H3z M3 7l9 6 9-6" /></svg>
            </span>
            <span className="min-w-0"><span className="block text-sm text-slate-500">Email</span><span className="block break-all text-base font-semibold text-slate-900">{CONTACT.email}</span></span>
          </a>
        </Reveal>

        <Reveal delay={200} className="card p-6 sm:p-8 lg:col-span-3">
          {state === 'sent' ? (
            <div className="py-10 text-center">
              <p className="text-xl font-semibold text-slate-900">Thank you, we got your message.</p>
              <p className="mt-2 text-slate-600">We will reply on {f.email} as soon as we can.</p>
              <button type="button" onClick={() => { setState('idle'); setF((p) => ({ ...p, message: '' })); }} className="mt-6 rounded-full border border-slate-300 px-5 py-2 text-sm font-semibold hover:bg-slate-50">Send another message</button>
            </div>
          ) : (
            <form onSubmit={submit} className="relative space-y-4">
              <ErrorBanner error={error} />
              <div role="radiogroup" aria-label="Topic" className="flex flex-wrap gap-2">
                {TOPICS.map(([v, t]) => (
                  <button key={v} type="button" role="radio" aria-checked={f.topic === v} onClick={() => setF((p) => ({ ...p, topic: v }))} className={`rounded-full border px-4 py-1.5 text-sm font-medium ${f.topic === v ? 'border-accent bg-accent-tint text-accent-ink' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}>{t}</button>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Labeled label="Your name"><input required minLength={2} maxLength={100} className={inputClass} value={f.name} onChange={set('name')} autoComplete="name" /></Labeled>
                <Labeled label="Phone (optional)"><input type="tel" inputMode="tel" className={inputClass} value={f.phone} onChange={set('phone')} autoComplete="tel" /></Labeled>
              </div>
              <Labeled label="Email"><input type="email" required className={inputClass} value={f.email} onChange={set('email')} autoComplete="email" /></Labeled>
              <Labeled label="How can we help?"><textarea required minLength={10} maxLength={2000} rows={5} className={inputClass} value={f.message} onChange={set('message')} placeholder="Tell us about your hostel: how many beds, and what you would like to manage." /></Labeled>
              <Honeypot value={f.website} onChange={set('website')} />
              <button type="submit" disabled={state === 'sending'} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-accent px-6 text-[15px] font-semibold text-onaccent hover:bg-accent-hover disabled:opacity-60 sm:w-auto">{state === 'sending' ? 'Sending…' : 'Send message'}</button>
            </form>
          )}
        </Reveal>
      </div>
    </SitePage>
  );
}
