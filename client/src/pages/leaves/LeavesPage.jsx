import { useDialog } from '../../components/ConfirmDialog.jsx';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import StatusPill from '../../components/leaves/StatusPill.jsx';
import { SkeletonTable } from '../../components/Skeleton.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { span, TYPE_LABEL } from '../../lib/leaves.js';
import { decideLeave, listLeaves, markLeaveIn, markLeaveOut } from '../../services/leaves.js';

const btn = 'rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-60';

/**
 * One list for two jobs. `gate` (security guards): who is approved to leave or arrive late, with Out / In buttons.
 * Otherwise (wardens, owners): requests to approve or reject, plus the same gate buttons.
 */
export default function LeavesPage({ gate = false }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { prompt, dialog } = useDialog();
  const [tab, setTab] = useState(gate ? 'gate' : 'pending');
  const canDecide = user.role !== 'security';
  const { data, error, isLoading } = useQuery({ queryKey: ['leaves', tab], queryFn: () => listLeaves({ view: tab }), refetchInterval: gate ? 30_000 : false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['leaves'] });
  const act = useMutation({
    mutationFn: ({ id, kind, reason }) => ({ approve: () => decideLeave(id, 'approve'), reject: () => decideLeave(id, 'reject', reason || undefined), out: () => markLeaveOut(id), in: () => markLeaveIn(id) })[kind](),
    onSuccess: refresh,
  });

  const tabs = gate ? [['gate', 'Gate log']] : [['pending', 'Waiting for approval'], ['gate', 'At the gate'], ['all', 'All']];
  const rows = data?.items ?? [];
  return (
    <div className="space-y-4">
      <h1 className="page-title">{gate ? 'Gate log' : 'Leave & late entry'}</h1>
      {tabs.length > 1 && (
        <div role="tablist" className="flex gap-1 rounded-full bg-slate-100 p-1 sm:w-fit">
          {tabs.map(([id, text]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex-1 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold sm:flex-none ${tab === id ? 'bg-white text-slate-900 shadow-card' : 'text-slate-600'}`}>{text}</button>
          ))}
        </div>
      )}
      {gate && <p className="text-sm text-slate-500">Approved leaves and late entries. Tap <strong>Out</strong> when a student leaves and <strong>In</strong> when they are back.</p>}
      <ErrorBanner error={error ?? act.error} />
      {dialog}
      {isLoading ? <SkeletonTable cols={5} /> : rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-10 text-center text-slate-500">{tab === 'pending' ? 'Nothing is waiting for approval.' : 'Nothing to show.'}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500">
              <tr><th className="px-4 py-2">Student</th><th className="px-4 py-2">Type</th><th className="px-4 py-2">When</th><th className="px-4 py-2">Reason</th><th className="px-4 py-2">Status</th><th className="px-4 py-2" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3"><div className="font-medium text-slate-800">{l.resident.fullName}</div><div className="text-xs text-slate-500">{[l.resident.room, l.resident.phone].filter(Boolean).join(' · ')}</div></td>
                  <td className="px-4 py-3">{TYPE_LABEL[l.type]}</td>
                  <td className="px-4 py-3">{span(l)}</td>
                  <td className="px-4 py-3"><div>{l.reason}</div>{l.destination && <div className="text-xs text-slate-500">To {l.destination}{l.contactPhone ? ` · ${l.contactPhone}` : ''}</div>}</td>
                  <td className="px-4 py-3"><StatusPill status={l.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {canDecide && l.status === 'pending' && <><button type="button" className={`${btn} !border-green-300 text-green-800`} disabled={act.isPending} onClick={() => act.mutate({ id: l.id, kind: 'approve' })}>Approve</button><button type="button" className={btn} disabled={act.isPending} onClick={async () => { const reason = await prompt({ title: 'Reject this request', label: 'Reason for the student (optional)', confirmLabel: 'Reject', danger: true }); if (reason !== null) act.mutate({ id: l.id, kind: 'reject', reason }); }}>Reject</button></>}
                      {l.status === 'approved' && l.type === 'leave' && <button type="button" className={btn} disabled={act.isPending} onClick={() => act.mutate({ id: l.id, kind: 'out' })}>Out</button>}
                      {(l.status === 'out' || (l.status === 'approved' && l.type === 'late_entry')) && <button type="button" className={btn} disabled={act.isPending} onClick={() => act.mutate({ id: l.id, kind: 'in' })}>In</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
