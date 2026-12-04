import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import Modal from '../../components/Modal.jsx';
import { SkeletonKpis, SkeletonTable } from '../../components/Skeleton.jsx';
import useDebounced from '../../hooks/useDebounced.js';
import { formatPaise } from '../../lib/format.js';
import { extendOwner, getPlatformOverview, listContactMessages, listPlatformOwners, markMessageHandled, setOwnerStatus } from '../../services/platform.js';

const PLAN = {
  trialing: 'bg-blue-50 text-blue-700',
  active: 'bg-green-50 text-green-700',
  expired: 'bg-red-50 text-red-700',
};
const date = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

const Stat = ({ label, value, sub }) => (
  <div className="card p-4">
    <p className="text-[13px] font-medium text-slate-500">{label}</p>
    <p className="tnum mt-2 text-2xl font-semibold tracking-tight text-slate-800">{value}</p>
    {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
  </div>
);

export default function PlatformPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const search = useDebounced(q, 250);
  const overview = useQuery({ queryKey: ['platform', 'overview'], queryFn: getPlatformOverview });
  const owners = useQuery({ queryKey: ['platform', 'owners', search], queryFn: () => listPlatformOwners(search) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['platform'] });
  const inbox = useQuery({ queryKey: ['platform', 'messages'], queryFn: listContactMessages });
  const handle = useMutation({ mutationFn: ({ id, handled }) => markMessageHandled(id, handled), onSuccess: refresh });
  const extend = useMutation({ mutationFn: ({ id, days }) => extendOwner(id, days), onSuccess: refresh });
  const status = useMutation({ mutationFn: ({ id, next }) => setOwnerStatus(id, next), onSuccess: refresh });

  // One in-app dialog for both owner actions: { kind: 'extend' | 'status', owner }.
  const [dialog, setDialog] = useState(null);
  const [days, setDays] = useState('30');
  const onExtend = (o) => { setDays('30'); setDialog({ kind: 'extend', owner: o }); };
  const onStatus = (o) => setDialog({ kind: 'status', owner: o });
  const closeDialog = () => setDialog(null);
  const nextStatus = dialog?.owner.status === 'suspended' ? 'active' : 'suspended';
  const daysValue = Number(days);
  const daysOk = Number.isInteger(daysValue) && daysValue > 0 && daysValue <= 3650;
  const confirmDialog = (e) => {
    e.preventDefault();
    if (dialog.kind === 'extend') {
      if (!daysOk) return;
      extend.mutate({ id: dialog.owner.id, days: daysValue });
    } else {
      status.mutate({ id: dialog.owner.id, next: nextStatus });
    }
    closeDialog();
  };

  const o = overview.data;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Platform</h1>
        <div className="flex gap-2 text-sm">
          <Link to="/admin/properties" className="rounded-md border border-slate-300 px-3 py-2 font-medium hover:bg-slate-50">All properties</Link>
          <Link to="/admin/dashboard" className="rounded-md border border-slate-300 px-3 py-2 font-medium hover:bg-slate-50">Property dashboard</Link>
        </div>
      </div>
      <ErrorBanner error={overview.error ?? owners.error ?? extend.error ?? status.error} />

      {overview.isLoading ? <SkeletonKpis /> : o && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Owners" value={o.owners} sub={`${o.paying} paying · ${o.trialing} on trial · ${o.expired} expired`} />
          <Stat label="Properties" value={o.properties} />
          <Stat label="Residents" value={o.residents} />
          <Stat label="Subscription revenue" value={formatPaise(o.revenuePaise)} sub="Captured through Razorpay" />
        </div>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-slate-800">Owners</h2>
          <input aria-label="Search owners" type="search" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-72" />
        </div>
        {owners.isLoading ? <SkeletonTable cols={6} /> : (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-4 py-2">Owner</th><th className="px-4 py-2">Properties</th><th className="px-4 py-2">Residents</th>
                  <th className="px-4 py-2">Plan</th><th className="px-4 py-2">Access until</th><th className="px-4 py-2">Joined</th><th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(owners.data ?? []).length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No owners found.</td></tr>}
                {(owners.data ?? []).map((w) => (
                  <tr key={w.id}>
                    <td className="px-4 py-3"><div className="font-medium text-slate-800">{w.name}{w.status === 'suspended' && <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-700">Suspended</span>}</div><div className="text-xs text-slate-500">{w.email}</div></td>
                    <td className="px-4 py-3">{w.properties}</td>
                    <td className="px-4 py-3">{w.residents}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${PLAN[w.plan.status]}`}>{w.plan.status === 'trialing' ? 'Trial' : w.plan.status}</span></td>
                    <td className="px-4 py-3">{date(w.plan.accessUntil)}<span className="block text-xs text-slate-500">{w.plan.daysLeft} days left</span></td>
                    <td className="px-4 py-3">{date(w.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => onExtend(w)} className="rounded border border-slate-300 px-2 py-1 text-xs font-medium hover:bg-slate-50">Extend</button>
                        <button type="button" onClick={() => onStatus(w)} className="rounded border border-slate-300 px-2 py-1 text-xs font-medium hover:bg-slate-50">{w.status === 'suspended' ? 'Activate' : 'Suspend'}</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight text-slate-800">Contact messages {inbox.data && <span className="text-sm font-normal text-slate-500">({inbox.data.filter((m) => !m.handled).length} open)</span>}</h2>
        {inbox.isLoading ? <SkeletonTable cols={3} rows={3} /> : (inbox.data ?? []).length === 0 ? (
          <p className="text-sm text-slate-500">No messages yet.</p>
        ) : (
          <ul className="space-y-2">
            {inbox.data.map((m) => (
              <li key={m.id} className={`rounded-lg border bg-white p-4 ${m.handled ? 'border-slate-200 opacity-70' : 'border-slate-300'}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-800">{m.name} <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">{m.topic}</span></p>
                    <p className="text-sm text-slate-600"><a className="hover:underline" href={`mailto:${m.email}`}>{m.email}</a>{m.phone && <> · <a className="tnum hover:underline" href={`tel:${m.phone}`}>{m.phone}</a></>} · {date(m.createdAt)}</p>
                  </div>
                  <button type="button" onClick={() => handle.mutate({ id: m.id, handled: !m.handled })} className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50">{m.handled ? 'Reopen' : 'Mark handled'}</button>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{m.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      {dialog && (
        <Modal title={dialog.kind === 'extend' ? 'Extend access' : `${nextStatus === 'suspended' ? 'Suspend' : 'Re-activate'} owner`} onClose={closeDialog}>
          <form onSubmit={confirmDialog} className="space-y-4">
            <p className="text-sm text-slate-600">
              <span className="font-medium text-slate-800">{dialog.owner.name}</span>
              <span className="block text-xs text-slate-500">{dialog.owner.email}</span>
            </p>
            {dialog.kind === 'extend' ? (
              <div>
                <label htmlFor="extend-days" className="mb-1 block text-sm font-medium text-slate-700">Extra days of access</label>
                <input id="extend-days" type="number" min="1" max="3650" step="1" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
                <div className="mt-2 flex gap-2">
                  {[7, 30, 90, 365].map((d) => (
                    <button key={d} type="button" onClick={() => setDays(String(d))} className="rounded-full border border-slate-300 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50">{d} days</button>
                  ))}
                </div>
                {!daysOk && <p className="mt-2 text-xs text-red-600">Enter a whole number of days between 1 and 3650.</p>}
              </div>
            ) : (
              <p className="text-sm text-slate-600">{nextStatus === 'suspended' ? 'They and their staff will be signed out and cannot sign in until you re-activate them.' : 'They and their staff will be able to sign in again.'}</p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={closeDialog} className="min-h-[40px] rounded-md border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">Cancel</button>
              <button type="submit" disabled={dialog.kind === 'extend' && !daysOk} className={`min-h-[40px] rounded-md px-4 text-sm font-semibold text-white disabled:opacity-50 ${dialog.kind === 'status' && nextStatus === 'suspended' ? 'bg-red-600 hover:bg-red-700' : 'bg-accent hover:bg-accent-hover'}`}>
                {dialog.kind === 'extend' ? 'Extend access' : nextStatus === 'suspended' ? 'Suspend' : 'Re-activate'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
