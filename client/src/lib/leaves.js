export const TYPE_LABEL = { leave: 'Leave', late_entry: 'Late entry' };
export const STATUS = {
  pending: { label: 'Waiting for approval', tone: 'bg-amber-50 text-amber-800' },
  approved: { label: 'Approved', tone: 'bg-green-50 text-green-700' },
  rejected: { label: 'Rejected', tone: 'bg-red-50 text-red-700' },
  cancelled: { label: 'Cancelled', tone: 'bg-slate-100 text-slate-600' },
  out: { label: 'Out', tone: 'bg-blue-50 text-blue-700' },
  returned: { label: 'Returned', tone: 'bg-slate-100 text-slate-600' },
};
export const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
// "when do they leave / come back" in one line, whatever the type.
export const span = (l) => (l.type === 'late_entry' ? `Expected back ${when(l.toAt)}` : `${when(l.fromAt)} → ${when(l.toAt)}`);
