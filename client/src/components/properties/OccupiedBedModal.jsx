import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import ErrorBanner from '../ErrorBanner.jsx';
import Modal from '../Modal.jsx';
import { SkeletonDetail } from '../Skeleton.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate, formatPaise } from '../../lib/format.js';
import { hasAnyPermission, PERMISSIONS } from '../../lib/permissions.js';
import { ROLE_HOME } from '../../lib/roles.js';
import { getBalance } from '../../services/rent.js';
import { getResident } from '../../services/residents.js';

const Row = ({ k, children }) => (
  <div className="flex justify-between gap-4 py-1 text-sm">
    <dt className="text-slate-500">{k}</dt>
    <dd className="text-right font-medium text-slate-800">{children}</dd>
  </div>
);

// Who is living in this bed: the card an occupied bed opens. The stay comes from the beds screen; contact details and
// what they owe are loaded here (only for roles that may see them).
export default function OccupiedBedModal({ room, bed, stay, onEditBed, onClose }) {
  const { user } = useAuth();
  const residentId = stay.resident.id;
  const canSeeMoney = hasAnyPermission(user, PERMISSIONS.PAYMENTS_VIEW);
  const resident = useQuery({ queryKey: ['resident', residentId], queryFn: () => getResident(residentId) });
  const balance = useQuery({ queryKey: ['balance', residentId], queryFn: () => getBalance(residentId), enabled: canSeeMoney });
  const r = resident.data;

  return (
    <Modal title={`Room ${room.number} · Bed ${bed.label}`} onClose={onClose}>
      <ErrorBanner error={resident.error} />
      <div className="mb-3">
        <p className="text-lg font-semibold text-slate-900">{stay.resident.fullName}</p>
        <p className="text-sm text-slate-500">{stay.reservationTimer ? 'Reserved, not yet arrived' : 'Living here now'}</p>
      </div>
      {resident.isLoading ? <SkeletonDetail cards={1} /> : (
        <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 px-3">
          <Row k="Phone">{r?.phone ?? stay.resident.phone ?? '—'}</Row>
          <Row k="Email">{r?.email ?? '—'}</Row>
          <Row k={stay.reservationTimer ? 'Arrives' : 'Since'}>{formatDate(stay.checkInDate)}</Row>
          <Row k="Expected check-out">{formatDate(stay.expectedCheckOutDate)}</Row>
          <Row k="Monthly rent">{formatPaise(stay.monthlyRentPaise)}</Row>
          <Row k="Deposit">
            {formatPaise(stay.depositPaise)}
            {stay.depositPaise > 0 && <span className={`ml-2 rounded px-1.5 py-0.5 text-xs ${stay.depositReceipt?.number ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-800'}`}>{stay.depositReceipt?.number ? 'Paid' : 'Not recorded'}</span>}
          </Row>
          {canSeeMoney && (
            <Row k="Rent outstanding">
              {balance.isLoading ? '…' : (
                <span className={balance.data?.outstandingPaise > 0 ? 'text-red-600' : 'text-green-700'}>{formatPaise(balance.data?.outstandingPaise ?? 0)}</span>
              )}
            </Row>
          )}
          <Row k="ID check"><span className="capitalize">{r?.idVerification?.status?.replace('_', ' ') ?? '—'}</span></Row>
        </dl>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {onEditBed && <button type="button" onClick={onEditBed} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">Bed settings</button>}
        <Link to={`${ROLE_HOME[user.role]}/residents/${residentId}`} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-onaccent hover:bg-accent-hover">Open full profile</Link>
      </div>
    </Modal>
  );
}
