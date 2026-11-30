import { STATUS } from '../../lib/leaves.js';

export default function StatusPill({ status }) {
  const s = STATUS[status] ?? STATUS.cancelled;
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.tone}`}>{s.label}</span>;
}
