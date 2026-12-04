import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../ErrorBanner.jsx';
import InvitePhoneShare from '../InvitePhoneShare.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { inviteLink } from '../../lib/inviteShare.js';
import { inviteResident } from '../../services/residents.js';

// `initial` is the invite returned by a check-in that already invited the student.
export default function InvitePanel({ resident, canInvite, initial }) {
  const queryClient = useQueryClient();
  const { user: me } = useAuth();
  const [invite, setInvite] = useState(initial ?? null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const send = async () => {
    setError(null);
    setBusy(true);
    try {
      setInvite(await inviteResident(resident.id));
      await queryClient.invalidateQueries({ queryKey: ['resident', resident.id] });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const link = invite?.inviteToken ? inviteLink(invite.inviteToken) : null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-2 text-sm">
      <ErrorBanner error={error} />
      {invite?.linked ? (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
          {resident.fullName} already has a StayOS account, so this stay is linked to it. They were emailed, and will see it under <strong>Resident view</strong> when they sign in with their usual login.
        </p>
      ) : link ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
          <p className="font-medium text-amber-900">Invite created{resident.email ? ` and emailed to ${resident.email}` : ''}</p>
          <p className="mt-1 break-all font-mono text-xs text-amber-900">{link}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" onClick={copy} className="rounded border border-amber-300 px-2 py-1 text-xs font-medium">
              {copied ? 'Copied' : 'Copy link'}
            </button>
            <InvitePhoneShare token={invite.inviteToken} phone={resident.phone} name={resident.fullName} inviter={me.name} />
          </div>
        </div>
      ) : invite ? (
        <p className="text-emerald-700">Invite sent to {resident.email}.</p>
      ) : resident.userId ? (
        <p className="text-emerald-700">Linked to a StayOS account.</p>
      ) : canInvite && resident.email ? (
        <button type="button" disabled={busy} onClick={send} className="rounded-md border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-60">
          {busy ? 'Inviting…' : 'Invite to create an account'}
        </button>
      ) : (
        <p className="text-slate-500">{resident.email ? 'No account yet.' : 'Add an email address to invite this resident.'}</p>
      )}
    </div>
  );
}
