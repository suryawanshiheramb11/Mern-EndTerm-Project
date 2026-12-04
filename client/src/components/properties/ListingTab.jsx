import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../ErrorBanner.jsx';
import { SkeletonDetail } from '../Skeleton.jsx';
import { publicLink } from '../../lib/enquiries.js';
import { getProperty, updateProperty } from '../../services/properties.js';

const area = 'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-800';

function Form({ property }) {
  const qc = useQueryClient();
  const [enabled, setEnabled] = useState(Boolean(property.listing?.enabled));
  const [about, setAbout] = useState(property.listing?.about ?? '');
  const [state, setState] = useState('idle'); // idle | saving | saved
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const link = publicLink(property.id);

  const save = async (e) => {
    e.preventDefault();
    setError(null);
    setState('saving');
    try {
      await updateProperty(property.id, { listing: { enabled, about } });
      await qc.invalidateQueries({ queryKey: ['property', property.id] });
      setState('saved');
    } catch (err) {
      setError(err);
      setState('idle');
    }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); }
  };

  return (
    <form onSubmit={save} className="max-w-2xl space-y-5">
      <ErrorBanner error={error} />
      {state === 'saved' && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Saved.</p>}
      <section className="card space-y-4 p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-slate-800">Public enquiry page</h2>
            <p className="mt-1 text-sm text-slate-600">Anyone with the link can see your hostel and send their details. You get each one as a lead under Enquiries.</p>
          </div>
          <button type="button" role="switch" aria-checked={enabled} aria-label="Enquiry page on" onClick={() => { setState('idle'); setEnabled((v) => !v); }} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${enabled ? 'bg-accent' : 'bg-slate-300'}`}>
            <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
        </div>
        <label className="block text-sm font-medium text-slate-600">About your hostel (shown on the page)
          <textarea rows={5} maxLength={800} className={area} value={about} onChange={(e) => { setState('idle'); setAbout(e.target.value); }} placeholder="Location highlights, food, rules, who it suits…" />
        </label>
        <p className="text-xs text-slate-500">The page also shows your name, address, facilities, starting rent, beds available and the contact phone from the property details.</p>
      </section>

      {enabled && (
        <section className="card space-y-3 p-5">
          <h2 className="font-semibold text-slate-800">Share this link</h2>
          <input readOnly value={link} onFocus={(e) => e.target.select()} className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-700" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">{copied ? 'Copied' : 'Copy link'}</button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`Looking for a bed? Enquire at ${property.name}: ${link}`)}`} target="_blank" rel="noreferrer" className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">Share on WhatsApp</a>
            <a href={link} target="_blank" rel="noreferrer" className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">Preview</a>
          </div>
          <p className="text-xs text-slate-500">Put it on your Google listing, Instagram bio, or print it as a QR code at the gate.</p>
        </section>
      )}
      <button type="submit" disabled={state === 'saving'} className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-accent px-6 text-[15px] font-semibold text-onaccent hover:bg-accent-hover disabled:opacity-60">{state === 'saving' ? 'Saving…' : 'Save'}</button>
    </form>
  );
}

export default function ListingTab({ propertyId }) {
  const { data, error, isLoading } = useQuery({ queryKey: ['property', propertyId], queryFn: () => getProperty(propertyId) });
  if (isLoading) return <SkeletonDetail cards={2} />;
  if (error) return <ErrorBanner error={error} />;
  return <Form property={data} />;
}
