import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { DatePicker } from '../../components/pickers/Picker.jsx';
import { Honeypot, inputClass, Labeled } from '../../components/site/FormBits.jsx';
import SitePage from '../../components/site/SitePage.jsx';
import { SkeletonDetail } from '../../components/Skeleton.jsx';
import { INTEREST, telLink } from '../../lib/enquiries.js';
import { formatPaise } from '../../lib/format.js';
import { getPublicListing, submitPublicEnquiry } from '../../services/public.js';

// What a visitor sees when they open a hostel's enquiry link. Only what the owner chose to publish.
export default function PublicEnquiry() {
  const { propertyId } = useParams();
  const { data: p, error: loadError, isLoading } = useQuery({ queryKey: ['public', propertyId], queryFn: () => getPublicListing(propertyId), retry: false });
  const [f, setF] = useState({ name: '', phone: '', email: '', interest: 'any', moveInDate: '', message: '', website: '' });
  const [state, setState] = useState('idle');
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF((prev) => ({ ...prev, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setState('sending');
    try {
      await submitPublicEnquiry(propertyId, { ...f, email: f.email || undefined, moveInDate: f.moveInDate || undefined, message: f.message || undefined });
      setState('sent');
    } catch (err) {
      setError(err);
      setState('idle');
    }
  };

  if (isLoading) return <SitePage><SkeletonDetail cards={2} /></SitePage>;
  if (loadError) return <SitePage width="max-w-xl"><div className="card p-8 text-center"><p className="text-lg font-semibold text-slate-900">This page is not available</p><p className="mt-2 text-slate-600">The link may be wrong, or the hostel has not turned on enquiries yet.</p></div></SitePage>;

  return (
    <SitePage>
      <div className="grid gap-8 lg:grid-cols-5">
        <section className="lg:col-span-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-ink">{p.type === 'pg' ? 'PG' : p.type}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">{p.name}</h1>
          <p className="mt-2 text-slate-600">{p.address.line1}, {p.address.city}, {p.address.state} {p.address.pincode}</p>
          {p.about && <p className="mt-5 whitespace-pre-line leading-relaxed text-slate-700">{p.about}</p>}
          <dl className="mt-6 grid grid-cols-2 gap-3">
            {p.rentFromPaise && <div className="card p-4"><dt className="text-xs text-slate-500">Rent from</dt><dd className="tnum mt-1 text-lg font-semibold text-slate-900">{formatPaise(p.rentFromPaise)}<span className="text-xs font-normal text-slate-500"> /month</span></dd></div>}
            <div className="card p-4"><dt className="text-xs text-slate-500">Beds available</dt><dd className="tnum mt-1 text-lg font-semibold text-slate-900">{p.availableBeds > 0 ? p.availableBeds : 'Ask us'}</dd></div>
          </dl>
          {p.facilities.length > 0 && <ul className="mt-5 flex flex-wrap gap-2">{p.facilities.map((x) => <li key={x} className="rounded-full bg-white px-3 py-1 text-sm capitalize text-slate-700 ring-1 ring-slate-200">{x}</li>)}</ul>}
          {p.contact.phone && (
            <a href={telLink(p.contact.phone)} className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-100">
              Call {p.contact.name ?? 'the hostel'}: <span className="tnum">{p.contact.phone}</span>
            </a>
          )}
        </section>

        <section className="card p-6 sm:p-8 lg:col-span-3">
          {state === 'sent' ? (
            <div className="py-10 text-center">
              <p className="text-xl font-semibold text-slate-900">Thank you, {f.name.split(' ')[0]}!</p>
              <p className="mt-2 text-slate-600">{p.name} has your details and will contact you on {f.phone} soon.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="relative space-y-4">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">Ask about a bed</h2>
              <ErrorBanner error={error} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Labeled label="Your name"><input required minLength={2} maxLength={100} className={inputClass} value={f.name} onChange={set('name')} autoComplete="name" /></Labeled>
                <Labeled label="Phone"><input required type="tel" inputMode="tel" className={inputClass} value={f.phone} onChange={set('phone')} autoComplete="tel" /></Labeled>
              </div>
              <Labeled label="Email (optional)"><input type="email" className={inputClass} value={f.email} onChange={set('email')} autoComplete="email" /></Labeled>
              <div>
                <p className="text-sm font-medium text-slate-600">What are you looking for?</p>
                <div role="radiogroup" aria-label="Looking for" className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(INTEREST).map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={f.interest === v} onClick={() => setF((prev) => ({ ...prev, interest: v }))} className={`rounded-full border px-4 py-1.5 text-sm font-medium ${f.interest === v ? 'border-accent bg-accent-tint text-accent-ink' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}>{t}</button>)}
                </div>
              </div>
              <div className="text-sm font-medium text-slate-600">Planning to move in
                <div className="mt-1.5"><DatePicker label="Move-in date" placeholder="Select a date" value={f.moveInDate} min={new Date().toISOString().slice(0, 10)} onChange={set('moveInDate')} className="!rounded-lg !px-3.5 !py-2.5 !text-base" /></div>
              </div>
              <Labeled label="Anything we should know? (optional)"><textarea rows={3} maxLength={1000} className={inputClass} value={f.message} onChange={set('message')} placeholder="Budget, room preference, questions…" /></Labeled>
              <Honeypot value={f.website} onChange={set('website')} />
              <button type="submit" disabled={state === 'sending'} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-accent px-6 text-[15px] font-semibold text-onaccent hover:bg-accent-hover disabled:opacity-60 sm:w-auto">{state === 'sending' ? 'Sending…' : 'Send my details'}</button>
              <p className="text-xs text-slate-500">We share your name and phone only with {p.name}, so they can reply to you.</p>
            </form>
          )}
        </section>
      </div>
    </SitePage>
  );
}
