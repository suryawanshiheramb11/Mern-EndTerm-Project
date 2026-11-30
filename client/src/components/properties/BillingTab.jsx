import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../ErrorBanner.jsx';
import SelectField from '../SelectField.jsx';
import { Field } from '../AuthForm.jsx';
import { SkeletonDetail } from '../Skeleton.jsx';
import { getProperty, updateProperty } from '../../services/properties.js';

const RATES = [0, 5, 12, 18, 28].map((r) => ({ value: String(r), label: `${r}%` }));
const area = 'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-800';

const docTitle = (f) => (!f.gstin.trim() ? 'Payment Receipt' : f.gstTreatment === 'taxable' && Number(f.gstRatePercent) > 0 ? 'Tax Invoice' : 'Bill of Supply');

const initial = (b = {}) => ({
  legalName: b.legalName ?? '', gstin: b.gstin ?? '', pan: b.pan ?? '',
  gstTreatment: b.gstTreatment ?? 'exempt', gstRatePercent: String(b.gstRatePercent ?? 0), sacCode: b.sacCode ?? '996311',
  accountName: b.bank?.accountName ?? '', accountNumber: b.bank?.accountNumber ?? '', ifsc: b.bank?.ifsc ?? '', bankName: b.bank?.bankName ?? '', upiId: b.bank?.upiId ?? '',
  terms: b.terms ?? '', signatory: b.signatory ?? '',
});

function Form({ propertyId, billing }) {
  const qc = useQueryClient();
  const [f, setF] = useState(() => initial(billing));
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setSaved(false); setF((p) => ({ ...p, [k]: e.target.value })); };
  const upper = (k) => (e) => { setSaved(false); setF((p) => ({ ...p, [k]: e.target.value.toUpperCase().replace(/\s/g, '') })); };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await updateProperty(propertyId, {
        billing: {
          legalName: f.legalName, gstin: f.gstin, pan: f.pan, gstTreatment: f.gstTreatment, gstRatePercent: Number(f.gstRatePercent), sacCode: f.sacCode,
          bank: { accountName: f.accountName, accountNumber: f.accountNumber, ifsc: f.ifsc, bankName: f.bankName, upiId: f.upiId },
          terms: f.terms, signatory: f.signatory,
        },
      });
      await qc.invalidateQueries({ queryKey: ['property', propertyId] });
      await qc.invalidateQueries({ queryKey: ['receipt'] });
      setSaved(true);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const registered = Boolean(f.gstin.trim());
  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6">
      <ErrorBanner error={error} />
      {saved && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Saved. New and reprinted receipts use these details.</p>}

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-800">Who the invoice is from</h2>
          <span className="rounded-full bg-accent-tint px-3 py-1 text-xs font-semibold text-accent-ink">Issues a: {docTitle(f)}</span>
        </div>
        <Field label="Business name on invoices (optional)" maxLength={150} value={f.legalName} onChange={set('legalName')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="GSTIN (leave empty if not registered)" maxLength={15} value={f.gstin} onChange={upper('gstin')} />
          <Field label="PAN (optional)" maxLength={10} value={f.pan} onChange={upper('pan')} />
        </div>
      </section>

      {registered && (
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold text-slate-800">GST on rent</h2>
          <div role="radiogroup" aria-label="GST treatment" className="grid gap-3 sm:grid-cols-2">
            {[['exempt', 'Exempt', 'No GST is charged. A Bill of Supply is issued.'], ['taxable', 'Taxable', 'GST is included in the rent. A Tax Invoice with CGST and SGST is issued.']].map(([value, title, hint]) => (
              <button key={value} type="button" role="radio" aria-checked={f.gstTreatment === value} onClick={() => { setSaved(false); setF((p) => ({ ...p, gstTreatment: value, gstRatePercent: value === 'taxable' && Number(p.gstRatePercent) === 0 ? '12' : p.gstRatePercent })); }} className={`rounded-xl border px-4 py-3 text-left ${f.gstTreatment === value ? 'border-accent bg-accent-tint' : 'border-slate-300 hover:bg-slate-50'}`}>
                <span className="block text-sm font-semibold text-slate-800">{title}</span>
                <span className="mt-0.5 block text-xs text-slate-600">{hint}</span>
              </button>
            ))}
          </div>
          {f.gstTreatment === 'taxable' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label="GST rate" options={RATES} value={f.gstRatePercent} onChange={set('gstRatePercent')} />
              <Field label="SAC code" maxLength={8} value={f.sacCode} onChange={set('sacCode')} />
            </div>
          )}
          <p className="text-xs text-slate-500">Rent is treated as GST-inclusive, so the invoice total always equals what the resident paid. Whether hostel or PG rent is exempt or taxable depends on the rent per day and your registration, so confirm the right choice with your accountant.</p>
        </section>
      )}

      <section className="card space-y-4 p-5">
        <h2 className="font-semibold text-slate-800">Bank and UPI (shown on the invoice)</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account name" maxLength={100} value={f.accountName} onChange={set('accountName')} />
          <Field label="Account number" inputMode="numeric" maxLength={24} value={f.accountNumber} onChange={set('accountNumber')} />
          <Field label="IFSC" maxLength={11} value={f.ifsc} onChange={upper('ifsc')} />
          <Field label="Bank" maxLength={100} value={f.bankName} onChange={set('bankName')} />
          <Field label="UPI id" maxLength={100} value={f.upiId} onChange={set('upiId')} />
          <Field label="Authorised signatory" maxLength={100} value={f.signatory} onChange={set('signatory')} />
        </div>
        <label className="block text-sm font-medium text-slate-600">Terms or note at the bottom
          <textarea rows={3} maxLength={600} className={area} value={f.terms} onChange={set('terms')} placeholder="e.g. Rent is due by the 5th of every month. Deposit is refundable at check-out." />
        </label>
      </section>

      <button type="submit" disabled={busy} className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-accent px-6 text-[15px] font-semibold text-onaccent hover:bg-accent-hover disabled:opacity-60">{busy ? 'Saving…' : 'Save billing details'}</button>
    </form>
  );
}

export default function BillingTab({ propertyId }) {
  const { data, error, isLoading } = useQuery({ queryKey: ['property', propertyId], queryFn: () => getProperty(propertyId) });
  if (isLoading) return <SkeletonDetail cards={2} />;
  if (error) return <ErrorBanner error={error} />;
  return <Form propertyId={propertyId} billing={data.billing} />;
}
