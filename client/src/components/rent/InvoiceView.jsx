import { formatPaise } from '../../lib/format.js';

const IST = { timeZone: 'Asia/Kolkata' };
const day = (d) => new Date(d).toLocaleDateString('en-IN', { ...IST, day: 'numeric', month: 'short', year: 'numeric' });
const time = (d) => new Date(d).toLocaleTimeString('en-IN', { ...IST, hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();

const Label = ({ children }) => <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{children}</p>;
const Row = ({ k, children }) => (
  <div className="flex justify-between gap-4 py-0.5 text-[13px]"><dt className="text-slate-500">{k}</dt><dd className="text-right text-slate-800">{children}</dd></div>
);

/** The server's invoice payload drawn as an A4 page. The same markup is what prints. */
export default function InvoiceView({ invoice: inv }) {
  const gst = inv.tax.type === 'tax_invoice';
  const igst = inv.tax.regime === 'igst';
  const credit = Boolean(inv.document.originalNumber);
  const { supplier: s, customer: c, payment: p, totals: t } = inv;

  return (
    <article id="receipt-print" className="invoice relative space-y-5 bg-white text-[13px] leading-snug text-slate-800">
      {inv.status.value === 'reversed' && <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center"><span className="-rotate-12 rounded-xl border-4 border-red-300 px-6 py-2 text-5xl font-bold uppercase tracking-widest text-red-300/70">Reversed</span></div>}

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="min-w-0 max-w-sm">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">{s.name}</h2>
          {s.name !== s.tradeName && <p className="text-slate-600">{s.tradeName}</p>}
          {s.address.map((l) => <p key={l} className="text-slate-600">{l}</p>)}
          {(s.phone || s.email) && <p className="text-slate-600">{[s.phone && `Phone ${s.phone}`, s.email].filter(Boolean).join(' · ')}</p>}
          {s.gstin && <p className="mt-1 font-semibold">GSTIN: <span className="tnum">{s.gstin}</span>{s.stateName && <span className="font-normal text-slate-500"> ({s.stateName}, {s.stateCode})</span>}</p>}
          {s.pan && <p className="text-slate-600">PAN: {s.pan}</p>}
        </div>
        <div className="text-right">
          <p className="text-lg font-bold uppercase tracking-wide text-accent-ink">{inv.document.title}</p>
          <p className="mt-1 font-semibold text-slate-900">No. <span className="tnum">{inv.document.number}</span></p>
          <p className="text-slate-600">Date: {day(p.paidAt)}</p>
          {inv.document.originalNumber && <p className="text-slate-600">Against receipt {inv.document.originalNumber}</p>}
          {inv.status.value === 'reversed' && <p className="font-semibold text-red-700">Reversed{inv.status.reversedByReceipt ? ` by ${inv.status.reversedByReceipt}` : ''}</p>}
          {!inv.status.verified && !credit && inv.status.value !== 'reversed' && <p className="text-amber-700">Awaiting owner verification</p>}
        </div>
      </header>

      <section className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label>Billed to</Label>
          <p className="mt-1 text-sm font-semibold text-slate-900">{c.name}</p>
          {c.name !== c.residentName && <p className="text-slate-600">Resident: {c.residentName}</p>}
          {c.room && <p className="text-slate-600">Room / bed: {c.room}</p>}
          {c.phone && <p className="text-slate-600">Phone: {c.phone}</p>}
          {c.email && <p className="text-slate-600">{c.email}</p>}
          {c.address && <p className="text-slate-600">{c.address}</p>}
          {c.gstin && <p className="font-semibold">GSTIN: <span className="tnum">{c.gstin}</span></p>}
        </div>
        <div>
          <Label>Payment</Label>
          <dl className="mt-1">
            <Row k="Method">{p.methodLabel}</Row>
            {p.reference && <Row k={p.online ? 'Gateway payment id' : 'Reference / UTR'}><span className="tnum break-all">{p.reference}</span></Row>}
            <Row k="Paid on">{day(p.paidAt)}</Row>
            <Row k="Recorded at">{day(p.recordedAt)}, {time(p.recordedAt)}</Row>
            {p.receivedBy && <Row k="Received by">{p.receivedBy}</Row>}
            <Row k="Place of supply">{inv.placeOfSupply}</Row>
          </dl>
        </div>
      </section>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[520px] text-left">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">#</th><th className="px-3 py-2">Description</th><th className="px-3 py-2">SAC</th>
              {gst && <><th className="px-3 py-2 text-right">Taxable</th><th className="px-3 py-2 text-right">{igst ? 'IGST' : 'CGST'}</th>{!igst && <th className="px-3 py-2 text-right">SGST</th>}</>}
              <th className="px-3 py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {inv.lines.map((l) => (
              <tr key={l.no} className="align-top">
                <td className="px-3 py-2 text-slate-500">{l.no}</td>
                <td className="px-3 py-2"><p className="font-medium text-slate-900">{l.description}</p><p className="text-xs text-slate-500">{l.detail}</p></td>
                <td className="tnum px-3 py-2 text-slate-600">{l.sac}</td>
                {gst && <><td className="tnum px-3 py-2 text-right">{formatPaise(l.taxablePaise)}</td><td className="tnum px-3 py-2 text-right">{formatPaise(igst ? l.igstPaise : l.cgstPaise)}</td>{!igst && <td className="tnum px-3 py-2 text-right">{formatPaise(l.sgstPaise)}</td>}</>}
                <td className="tnum px-3 py-2 text-right font-medium">{formatPaise(l.grossPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="grid gap-4 sm:grid-cols-[1fr_16rem]">
        <div className="space-y-2">
          <Label>Amount in words</Label>
          <p className="font-semibold text-slate-900">{t.inWords}</p>
          {(inv.balance.outstandingPaise > 0 || inv.balance.advancesPaise > 0) && (
            <p className="text-xs text-slate-500">
              Balance after this payment: {inv.balance.outstandingPaise > 0 ? `${formatPaise(inv.balance.outstandingPaise)} still due` : 'nothing due'}
              {inv.balance.advancesPaise > 0 ? `; advance held ${formatPaise(inv.balance.advancesPaise)}` : ''}.
            </p>
          )}
          <p className="text-xs text-slate-500">{inv.tax.note}</p>
        </div>
        <dl className="rounded-lg bg-slate-50 p-3">
          {gst && <Row k="Taxable value"><span className="tnum">{formatPaise(t.taxablePaise)}</span></Row>}
          {gst && (igst
            ? <Row k={`IGST @ ${inv.tax.ratePercent}%`}><span className="tnum">{formatPaise(t.igstPaise)}</span></Row>
            : <><Row k={`CGST @ ${inv.tax.ratePercent / 2}%`}><span className="tnum">{formatPaise(t.cgstPaise)}</span></Row><Row k={`SGST @ ${inv.tax.ratePercent / 2}%`}><span className="tnum">{formatPaise(t.sgstPaise)}</span></Row></>)}
          <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-slate-300 pt-2">
            <dt className="font-semibold text-slate-900">{credit ? 'Total reversed' : 'Total received'}</dt>
            <dd className="tnum text-lg font-bold text-slate-900">{formatPaise(t.grandTotalPaise)}</dd>
          </div>
        </dl>
      </section>

      {(inv.bank || inv.terms) && (
        <section className="grid gap-5 border-t border-slate-200 pt-4 sm:grid-cols-2">
          {inv.bank && (
            <div>
              <Label>Pay by transfer</Label>
              <dl className="mt-1">
                {inv.bank.accountName && <Row k="A/c name">{inv.bank.accountName}</Row>}
                {inv.bank.accountNumber && <Row k="A/c number"><span className="tnum">{inv.bank.accountNumber}</span></Row>}
                {inv.bank.ifsc && <Row k="IFSC"><span className="tnum">{inv.bank.ifsc}</span></Row>}
                {inv.bank.bankName && <Row k="Bank">{inv.bank.bankName}</Row>}
                {inv.bank.upiId && <Row k="UPI id">{inv.bank.upiId}</Row>}
              </dl>
            </div>
          )}
          {inv.terms && <div><Label>Terms</Label><p className="mt-1 whitespace-pre-line text-xs text-slate-600">{inv.terms}</p></div>}
        </section>
      )}

      <footer className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-4">
        <p className="max-w-xs text-[11px] text-slate-500">This is a computer-generated document and does not need a signature.</p>
        <div className="min-w-[12rem] text-right">
          <p className="text-xs text-slate-600">For {s.name}</p>
          <div className="mt-8 border-t border-slate-400 pt-1 text-xs text-slate-500">Authorised signatory{inv.signatory ? `: ${inv.signatory}` : ''}</div>
        </div>
      </footer>
    </article>
  );
}
