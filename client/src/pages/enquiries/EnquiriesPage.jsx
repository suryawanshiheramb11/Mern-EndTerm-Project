import Select from '../../components/Select.jsx';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import Modal from '../../components/Modal.jsx';
import { useDialog } from '../../components/ConfirmDialog.jsx';
import { DatePicker } from '../../components/pickers/Picker.jsx';
import PropertyPicker, { useActiveProperty } from '../../components/reports/PropertyPicker.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import { Field } from '../../components/AuthForm.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import useDebounced from '../../hooks/useDebounced.js';
import { INTEREST, SOURCE, STATUS, telLink, whatsappLink } from '../../lib/enquiries.js';
import { formatPaise } from '../../lib/format.js';
import { ROLE_HOME } from '../../lib/roles.js';
import { addEnquiry, convertEnquiry, listEnquiries, updateEnquiry } from '../../services/enquiries.js';

const TABS = [['', 'All'], ['new', 'New'], ['contacted', 'Contacted'], ['visit_scheduled', 'Visit planned'], ['converted', 'Joined'], ['lost', 'Lost']];
const btn = 'rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-60';
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const todayISO = () => new Date().toISOString().slice(0, 10);

function AddModal({ propertyId, onClose, onDone }) {
  const [f, setF] = useState({ name: '', phone: '', email: '', interest: 'any', source: 'walk_in', message: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await addEnquiry({ propertyId, ...f, email: f.email || undefined, message: f.message || undefined });
      onDone();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Add an enquiry" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <ErrorBanner error={error} />
        <Field label="Name" required minLength={2} value={f.name} onChange={set('name')} />
        <Field label="Phone" type="tel" required value={f.phone} onChange={set('phone')} />
        <Field label="Email (optional)" type="email" value={f.email} onChange={set('email')} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium text-slate-600">Looking for
            <Select value={f.interest} onChange={set('interest')} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base">{Object.entries(INTEREST).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Select>
          </label>
          <label className="block text-sm font-medium text-slate-600">How they came
            <Select value={f.source} onChange={set('source')} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base">{Object.entries(SOURCE).filter(([v]) => v !== 'website').map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Select>
          </label>
        </div>
        <Field label="Notes (optional)" maxLength={1000} value={f.message} onChange={set('message')} />
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-md border border-slate-300 px-3 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-onaccent hover:bg-accent-hover disabled:opacity-60">{busy ? 'Saving…' : 'Add enquiry'}</button>
        </div>
      </form>
    </Modal>
  );
}

function Lead({ e, onChange }) {
  const { user } = useAuth();
  const { confirm, prompt, dialog } = useDialog();
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const act = useMutation({ mutationFn: (body) => updateEnquiry(e.id, body), onSuccess: onChange });
  const convert = useMutation({ mutationFn: () => convertEnquiry(e.id), onSuccess: onChange });
  const s = STATUS[e.status];
  const overdue = e.followUpAt && new Date(e.followUpAt) <= new Date() && !['converted', 'lost'].includes(e.status);
  const closed = ['converted', 'lost'].includes(e.status);

  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900">{e.name}</h3>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.tone}`}>{s.label}</span>
            {e.askedAgainCount > 0 && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Asked again ×{e.askedAgainCount}</span>}
          </div>
          <p className="mt-0.5 text-sm text-slate-600"><span className="tnum">{e.phone}</span>{e.email ? ` · ${e.email}` : ''}</p>
          <p className="mt-0.5 text-xs text-slate-500">{INTEREST[e.interest]}{e.moveInDate ? ` · moving in ${day(e.moveInDate)}` : ''}{e.budgetPaise ? ` · budget ${formatPaise(e.budgetPaise)}` : ''} · {SOURCE[e.source]} · {day(e.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={telLink(e.phone)} className={btn}>Call</a>
          <a href={whatsappLink(e.phone, `Hi ${e.name.split(' ')[0]}, thanks for your enquiry about a bed. `)} target="_blank" rel="noreferrer" className={btn}>WhatsApp</a>
        </div>
      </div>
      {e.message && <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{e.message}</p>}

      {!closed && (
        <div className="flex flex-wrap items-center gap-2">
          {e.status === 'new' && <button type="button" className={btn} disabled={act.isPending} onClick={() => act.mutate({ status: 'contacted' })}>Mark contacted</button>}
          {e.status !== 'visit_scheduled' && <button type="button" className={btn} disabled={act.isPending} onClick={() => act.mutate({ status: 'visit_scheduled' })}>Visit planned</button>}
          <button type="button" className={`${btn} !border-green-300 text-green-800`} disabled={convert.isPending} onClick={async () => { if (await confirm({ title: `Add ${e.name} as a resident?`, message: 'Creates a resident record from this enquiry. You can assign a bed next.', confirmLabel: 'Add resident' })) convert.mutate(); }}>Convert to resident</button>
          <button type="button" className={btn} disabled={act.isPending} onClick={async () => { const reason = await prompt({ title: 'Mark as lost', label: 'Why was this lead lost? (optional)', confirmLabel: 'Mark lost', danger: true }); if (reason !== null) act.mutate({ status: 'lost', ...(reason && { lostReason: reason }) }); }}>Mark lost</button>
          <span className="ml-auto flex items-center gap-2 text-xs text-slate-500">
            <span className={overdue ? 'font-semibold text-red-700' : ''}>{overdue ? 'Follow up now' : 'Follow up'}</span>
            <DatePicker label="Follow-up date" placeholder="Set date" value={e.followUpAt ? e.followUpAt.slice(0, 10) : ''} min={todayISO()} onChange={(ev) => act.mutate({ followUpAt: ev.target.value || null })} className="!w-36 !py-1.5 !text-xs" />
          </span>
        </div>
      )}
      {e.status === 'lost' && e.lostReason && <p className="text-xs text-slate-500">Reason: {e.lostReason}</p>}
      {e.status === 'converted' && e.resident && <Link to={`${ROLE_HOME[user.role]}/residents/${e.resident}`} className="text-sm font-semibold text-accent-ink hover:underline">Open resident</Link>}
      <ErrorBanner error={act.error ?? convert.error} />
      {dialog}

      <div>
        <button type="button" onClick={() => setOpen((v) => !v)} className="text-xs font-semibold text-slate-500 hover:text-slate-800">{open ? 'Hide notes' : `Notes (${e.notes.length})`}</button>
        {open && (
          <div className="mt-2 space-y-2">
            {e.notes.map((n, i) => <p key={i} className="text-sm text-slate-700"><span className="text-xs text-slate-400">{day(n.at)}{n.byName ? ` · ${n.byName}` : ''}:</span> {n.text}</p>)}
            <form className="flex gap-2" onSubmit={(ev) => { ev.preventDefault(); if (note.trim()) { act.mutate({ note: note.trim() }); setNote(''); } }}>
              <input value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={500} placeholder="Add a note" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
              <button type="submit" className={btn}>Add</button>
            </form>
          </div>
        )}
      </div>
    </li>
  );
}

export default function EnquiriesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { items: properties } = useActiveProperty();
  const [selected, setSelected] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const search = useDebounced(q, 250);
  const propertyId = selected || properties[0]?.id || '';
  const property = properties.find((p) => p.id === propertyId);

  const list = useQuery({ queryKey: ['enquiries', propertyId, status, search], queryFn: () => listEnquiries({ propertyId, status, q: search }), enabled: Boolean(propertyId) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['enquiries'] });
  const counts = list.data?.counts ?? {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Enquiries</h1>
        <div className="flex flex-wrap gap-2">
          {properties.length > 1 && <PropertyPicker items={properties} value={propertyId} onChange={setSelected} />}
          <button type="button" onClick={() => setAdding(true)} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-onaccent hover:bg-accent-hover">Add enquiry</button>
        </div>
      </div>

      {property && !property.listing?.enabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-600">
          <span>Want leads without lifting a finger? Turn on your public enquiry page and share the link.</span>
          <Link to={`${ROLE_HOME[user.role]}/properties/${property.id}`} className="font-semibold text-accent-ink hover:underline">Set it up</Link>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="flex gap-1 overflow-x-auto rounded-full bg-slate-100 p-1">
          {TABS.map(([v, t]) => (
            <button key={v} type="button" role="tab" aria-selected={status === v} onClick={() => setStatus(v)} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${status === v ? 'bg-white text-slate-900 shadow-card' : 'text-slate-600'}`}>
              {t}{v ? (counts[v] ? ` ${counts[v]}` : '') : total ? ` ${total}` : ''}
            </button>
          ))}
        </div>
        <input type="search" aria-label="Search enquiries" placeholder="Search name or phone" value={q} onChange={(e) => setQ(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-64" />
      </div>

      <ErrorBanner error={list.error} />
      {list.isLoading ? <SkeletonList rows={3} /> : (list.data?.items ?? []).length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-10 text-center text-slate-500">{status || search ? 'No enquiries match.' : 'No enquiries yet. They appear here when someone fills in your enquiry page, or when you add one.'}</p>
      ) : (
        <ul className="space-y-3">{list.data.items.map((e) => <Lead key={e.id} e={e} onChange={refresh} />)}</ul>
      )}
      {adding && <AddModal propertyId={propertyId} onClose={() => setAdding(false)} onDone={refresh} />}
    </div>
  );
}
