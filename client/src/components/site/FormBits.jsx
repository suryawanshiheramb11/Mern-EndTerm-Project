export const inputClass = 'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-800 focus:border-accent-ink';

export function Labeled({ label, hint, children }) {
  return (
    <label className="block text-sm font-medium text-slate-600">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  );
}

/** Hidden from people, tempting to bots: anything typed here marks the submission as spam. */
export const Honeypot = ({ value, onChange }) => (
  <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
    <label>Website<input tabIndex={-1} autoComplete="off" value={value} onChange={onChange} /></label>
  </div>
);
