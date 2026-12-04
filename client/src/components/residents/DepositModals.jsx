import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../ErrorBanner.jsx';
import { Field } from '../AuthForm.jsx';
import Modal from '../Modal.jsx';
import ModalForm from '../ModalForm.jsx';
import SelectField from '../SelectField.jsx';
import { SkeletonDetail } from '../Skeleton.jsx';
import { DateField } from '../pickers/Picker.jsx';
import InvoiceView from '../rent/InvoiceView.jsx';
import { formatPaise, todayISO } from '../../lib/format.js';
import { getDepositReceipt, getDepositReceiptPdf, receiveDeposit } from '../../services/residents.js';

const METHODS = [{ value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }, { value: 'bank', label: 'Bank transfer' }, { value: 'card', label: 'Card' }, { value: 'other', label: 'Other' }];

/** Records that the resident handed over the deposit; this is what issues the numbered deposit receipt. */
export function ReceiveDepositModal({ stay, onClose, onRecorded }) {
  const queryClient = useQueryClient();
  const [f, setF] = useState({ method: 'cash', reference: '', receivedAt: todayISO() });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const onSubmit = async () => {
    await receiveDeposit(stay.id, { method: f.method, receivedAt: f.receivedAt, ...(f.reference.trim() && { reference: f.reference.trim() }) });
    await queryClient.invalidateQueries({ queryKey: ['stays'] });
    onRecorded?.();
  };

  return (
    <ModalForm title="Deposit received" onClose={onClose} onSubmit={onSubmit} submitLabel="Issue deposit receipt">
      <p className="text-sm text-slate-600">
        Record that <span className="font-medium text-slate-800">{formatPaise(stay.depositPaise)}</span> was paid as the refundable security deposit. A numbered receipt is issued, and you can print it or download the PDF.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Method" options={METHODS} value={f.method} onChange={set('method')} />
        <DateField label="Received on" max={todayISO()} required value={f.receivedAt} onChange={set('receivedAt')} />
      </div>
      <Field label="Reference (UTR / cheque no.)" maxLength={100} value={f.reference} onChange={set('reference')} />
    </ModalForm>
  );
}

/** The Security Deposit Receipt, drawn like the rent receipts, with Print and PDF download. */
export function DepositReceiptModal({ stay, onClose }) {
  const { data: invoice, error, isLoading } = useQuery({ queryKey: ['deposit-receipt', stay.id], queryFn: () => getDepositReceipt(stay.id) });
  const [busy, setBusy] = useState(false);
  const [pdfError, setPdfError] = useState(null);

  const download = async () => {
    setPdfError(null);
    setBusy(true);
    try {
      const url = URL.createObjectURL(await getDepositReceiptPdf(stay.id));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoice.document.number}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setPdfError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Security deposit receipt" onClose={onClose} wide>
      <ErrorBanner error={error ?? pdfError} />
      {isLoading && <SkeletonDetail cards={2} />}
      {invoice && (
        <>
          <InvoiceView invoice={invoice} />
          <div className="mt-4 flex flex-wrap justify-end gap-2 print:hidden">
            <button type="button" onClick={onClose} className="rounded-md border border-slate-300 px-3 py-2 text-sm">Close</button>
            <button type="button" onClick={() => window.print()} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">Print</button>
            <button type="button" disabled={busy} onClick={download} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-onaccent hover:bg-accent-hover disabled:opacity-60">{busy ? 'Preparing…' : 'Download PDF'}</button>
          </div>
        </>
      )}
    </Modal>
  );
}
