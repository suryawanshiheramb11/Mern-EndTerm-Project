import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import StatusPill from '../../components/leaves/StatusPill.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import { span, TYPE_LABEL } from '../../lib/leaves.js';
import { cancelLeave, createLeave, listMyLeaves } from '../../services/leaves.js';

const input = 'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-800';
const label = 'block text-sm font-medium text-slate-600';

// <input type="datetime-local"> has no zone; the browser's own zone is what the student means.
const toISO = (local) => (local ? new Date(local).toISOString() : undefined);
const nowLocal = (plusHours = 0) => {
  const d = new Date(Date.now() + plusHours * 3600 * 1000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function StudentLeaves() {
  const qc = useQueryClient();
  const [f, setF] = useState({ type: 'late_entry', fromAt: nowLocal(1), toAt: nowLocal(4), reason: '', destination: '', contactPhone: '' });
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const list = useQuery({ queryKey: ['me', 'leaves'], queryFn: listMyLeaves });
  const refresh = () => qc.invalidateQueries({ queryKey: ['me', 'leaves'] });

  const submit = useMutation({
    mutationFn: () => createLeave({
      type: f.type,
      fromAt: toISO(f.type === 'late_entry' ? f.toAt : f.fromAt),
      toAt: toISO(f.toAt),
      reason: f.reason,
      ...(f.destination && { destination: f.destination }),
      ...(f.contactPhone && { contactPhone: f.contactPhone }),
    }),
    onSuccess: () => { setSent(true); setF((p) => ({ ...p, reason: '', destination: '' })); refresh(); },
  });
  const cancel = useMutation({ mutationFn: cancelLeave, onSuccess: refresh });

  const late = f.type === 'late_entry';
  return (
    <div className="space-y-6">
      <h1 className="page-title text-[28px]">Leave &amp; late entry</h1>

      <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); setSent(false); submit.mutate(); }}>
        <div role="tablist" aria-label="Request type" className="flex gap-1 rounded-full bg-slate-100 p-1">
          {Object.entries(TYPE_LABEL).map(([value, text]) => (
            <button key={value} type="button" role="tab" aria-selected={f.type === value} onClick={() => setF((p) => ({ ...p, type: value }))} className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold ${f.type === value ? 'bg-white text-slate-900 shadow-card' : 'text-slate-600'}`}>{text}</button>
          ))}
        </div>
        <ErrorBanner error={submit.error} />
        {sent && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Sent. Your warden has been emailed a link to approve it.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {!late && <label className={label}>Leaving at<input type="datetime-local" required className={input} value={f.fromAt} min={nowLocal(-1)} onChange={set('fromAt')} /></label>}
          <label className={`${label} ${late ? 'sm:col-span-2' : ''}`}>{late ? 'Expected back at' : 'Back by'}<input type="datetime-local" required className={input} value={f.toAt} min={nowLocal(-1)} onChange={set('toAt')} /></label>
        </div>
        <label className={label}>Reason<textarea required rows={2} maxLength={500} className={input} value={f.reason} onChange={set('reason')} placeholder={late ? 'e.g. Train arrives at 11:40 pm' : 'e.g. Going home for the weekend'} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>Going to (optional)<input className={input} maxLength={200} value={f.destination} onChange={set('destination')} /></label>
          <label className={label}>Phone while away (optional)<input type="tel" inputMode="tel" className={input} value={f.contactPhone} onChange={set('contactPhone')} /></label>
        </div>
        <button type="submit" disabled={submit.isPending} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-accent px-6 text-[15px] font-semibold text-onaccent hover:bg-accent-hover disabled:opacity-60 sm:w-auto">{submit.isPending ? 'Sending…' : 'Send for approval'}</button>
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight text-slate-800">Your requests</h2>
        <ErrorBanner error={list.error ?? cancel.error} />
        {list.isLoading ? <SkeletonList rows={3} /> : (list.data?.items ?? []).length === 0 ? (
          <p className="text-sm text-slate-500">No requests yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {list.data.items.map((l) => (
              <li key={l.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-slate-800">{TYPE_LABEL[l.type]}</span><StatusPill status={l.status} /></div>
                  <p className="mt-1 text-sm text-slate-600">{span(l)}</p>
                  <p className="mt-0.5 text-sm text-slate-500">{l.reason}</p>
                  {l.decisionNote && <p className="mt-0.5 text-xs text-slate-500">Warden: {l.decisionNote}</p>}
                </div>
                {['pending', 'approved'].includes(l.status) && <button type="button" onClick={() => cancel.mutate(l.id)} className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50">Cancel</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
