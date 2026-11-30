import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import AuthLayout, { Alert } from '../../components/auth/AuthLayout.jsx';
import { SkeletonList } from '../../components/Skeleton.jsx';
import { span, TYPE_LABEL } from '../../lib/leaves.js';
import { decideApproval, getApproval } from '../../services/leaves.js';

// Opened from the email sent to wardens: no sign-in, the single-use link is the credential.
export default function ApproveLeave() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const { data: leave, error: loadError, isLoading } = useQuery({ queryKey: ['approval', token], queryFn: () => getApproval(token), enabled: /^[0-9a-f]{64}$/.test(token), retry: false });

  const decide = async (decision) => {
    setError('');
    setBusy(true);
    try {
      setResult((await decideApproval(token, decision, note.trim() || undefined)).status);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={result ? (result === 'approved' ? 'Approved' : 'Rejected') : 'Leave request'} subtitle={result ? 'The student has been told. You can close this page.' : 'Approve or reject without signing in.'}>
      {isLoading && <SkeletonList rows={2} />}
      {(loadError || !/^[0-9a-f]{64}$/.test(token)) && <Alert>{loadError?.message ?? 'This approval link is not valid.'}</Alert>}
      {leave && !result && (
        <div className="space-y-4">
          <Alert>{error}</Alert>
          <dl className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Student</dt><dd className="text-right font-medium text-slate-800">{leave.resident.fullName}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Property</dt><dd className="text-right text-slate-800">{leave.propertyName}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Request</dt><dd className="text-right text-slate-800">{TYPE_LABEL[leave.type]}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">When</dt><dd className="text-right text-slate-800">{span(leave)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-500">Reason</dt><dd className="text-right text-slate-800">{leave.reason}</dd></div>
            {leave.destination && <div className="flex justify-between gap-4"><dt className="text-slate-500">Going to</dt><dd className="text-right text-slate-800">{leave.destination}</dd></div>}
            {leave.contactPhone && <div className="flex justify-between gap-4"><dt className="text-slate-500">Phone</dt><dd className="text-right text-slate-800">{leave.contactPhone}</dd></div>}
          </dl>
          <label className="block text-sm font-medium text-slate-600">Note for the student (optional)
            <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-800" />
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" disabled={busy} onClick={() => decide('approve')} className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-accent px-6 text-[15px] font-semibold text-onaccent hover:bg-accent-hover disabled:opacity-60">Approve</button>
            <button type="button" disabled={busy} onClick={() => decide('reject')} className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-slate-300 bg-white px-6 text-[15px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60">Reject</button>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
