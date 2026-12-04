import { useCallback, useRef, useState } from 'react';
import Modal from './Modal.jsx';

/**
 * In-app replacement for window.confirm / window.prompt, in the same look as every other sheet.
 *
 *   const { confirm, prompt, dialog } = useDialog();
 *   if (!(await confirm({ title: 'Deactivate room?', message: '…', confirmLabel: 'Deactivate', danger: true }))) return;
 *   const reason = await prompt({ title: 'Reject request', label: 'Reason (optional)' }); // null when cancelled
 *   …render {dialog} once in the component.
 */
export function useDialog() {
  const [state, setState] = useState(null);
  const resolver = useRef(null);

  const open = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve;
    setState(opts);
  }), []);

  const settle = useCallback((value) => {
    resolver.current?.(value);
    resolver.current = null;
    setState(null);
  }, []);

  const confirm = useCallback((opts) => open({ ...opts, kind: 'confirm' }), [open]);
  const prompt = useCallback((opts) => open({ ...opts, kind: 'prompt' }), [open]);
  const dialog = state ? <DialogSheet {...state} onSettle={settle} /> : null;
  return { confirm, prompt, dialog };
}

function DialogSheet({ kind, title, message, label, placeholder, confirmLabel = 'Confirm', danger = false, onSettle }) {
  const [value, setValue] = useState('');
  const isPrompt = kind === 'prompt';
  const cancel = () => onSettle(isPrompt ? null : false);
  const submit = (e) => {
    e.preventDefault();
    onSettle(isPrompt ? value.trim() : true);
  };
  return (
    <Modal title={title} onClose={cancel}>
      <form onSubmit={submit} className="space-y-4">
        {message && <p className="text-sm text-slate-600">{message}</p>}
        {isPrompt && (
          <div>
            {label && <label htmlFor="dialog-input" className="mb-1 block text-sm font-medium text-slate-700">{label}</label>}
            <textarea id="dialog-input" rows={3} maxLength={500} value={value} placeholder={placeholder} onChange={(e) => setValue(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={cancel} className="min-h-[40px] rounded-md border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">Cancel</button>
          <button type="submit" className={`min-h-[40px] rounded-md px-4 text-sm font-semibold text-white ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-accent hover:bg-accent-hover'}`}>{confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}
