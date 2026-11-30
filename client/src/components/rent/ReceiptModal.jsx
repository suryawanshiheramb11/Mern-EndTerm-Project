import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ErrorBanner from '../ErrorBanner.jsx';
import Modal from '../Modal.jsx';
import { SkeletonDetail } from '../Skeleton.jsx';
import { getReceipt, getReceiptPdf } from '../../services/rent.js';
import InvoiceView from './InvoiceView.jsx';

// The invoice (or receipt, bill of supply, credit note: the server decides which) with Print and PDF download.
export default function ReceiptModal({ paymentId, onClose }) {
  const { data: r, error, isLoading } = useQuery({ queryKey: ['receipt', paymentId], queryFn: () => getReceipt(paymentId) });
  const [busy, setBusy] = useState(false);
  const [pdfError, setPdfError] = useState(null);

  const download = async () => {
    setPdfError(null);
    setBusy(true);
    try {
      const url = URL.createObjectURL(await getReceiptPdf(paymentId));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${r.invoice.document.number}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setPdfError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={r?.invoice.document.title ?? 'Receipt'} onClose={onClose} wide>
      <ErrorBanner error={error ?? pdfError} />
      {isLoading && <SkeletonDetail cards={2} />}
      {r && (
        <>
          <InvoiceView invoice={r.invoice} />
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
