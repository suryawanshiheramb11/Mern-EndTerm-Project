import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../Icon.jsx';
import { todayISO } from '../../lib/format.js';

/*
 * Themed date and month pickers that replace the browser's built-in ones, which cannot be styled.
 * Values are plain strings ('YYYY-MM-DD', 'YYYY-MM'). onChange receives { target: { value } } so
 * existing handlers written for <input> keep working. Dates are handled as strings, never as local
 * Date objects, so the time zone cannot shift a day.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const pad = (n) => String(n).padStart(2, '0');
const PANEL_W = 296;

const showDate = (v) => (v ? `${Number(v.slice(8, 10))} ${MONTHS[Number(v.slice(5, 7)) - 1]} ${v.slice(0, 4)}` : '');
const showMonth = (v) => (v ? `${FULL[Number(v.slice(5, 7)) - 1]} ${v.slice(0, 4)}` : '');

/** The trigger button plus a portal-rendered popover that flips above the field when there is no room below. */
function Shell({ display, placeholder, label, className, disabled, children, renderPanel }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const trigger = useRef(null);
  const panel = useRef(null);

  const place = useCallback(() => {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const height = panel.current?.offsetHeight ?? 340;
    const below = window.innerHeight - r.bottom;
    const top = below >= height + 12 || r.top < height + 12 ? r.bottom + 8 : r.top - height - 8;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - PANEL_W - 8));
    setPos({ top: Math.max(8, top), left });
  }, []);

  useLayoutEffect(() => { if (open) place(); }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const onDown = (e) => { if (!panel.current?.contains(e.target) && !trigger.current?.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === 'Escape') { close(); trigger.current?.focus(); } };
    const onScroll = (e) => { if (!panel.current?.contains(e.target)) close(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-3 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-800 hover:border-slate-400 focus:border-accent-ink disabled:opacity-60 ${className ?? ''}`}
      >
        <span className={display ? '' : 'text-slate-400'}>{display || placeholder}</span>
        <Icon name="calendar" size={18} />
      </button>
      {children}
      {open && createPortal(
        <div
          ref={panel}
          role="dialog"
          aria-label={label}
          style={{ position: 'fixed', top: pos?.top ?? -9999, left: pos?.left ?? -9999, width: PANEL_W, zIndex: 90 }}
          className="animate-fade-in rounded-2xl border border-slate-200 bg-white p-3 shadow-sheet"
        >
          {renderPanel(() => setOpen(false))}
        </div>,
        document.body,
      )}
    </>
  );
}

const Nav = ({ title, onPrev, onNext, onTitle, prevDisabled, nextDisabled }) => (
  <div className="mb-2 flex items-center justify-between">
    <button type="button" aria-label="Previous" disabled={prevDisabled} onClick={onPrev} className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30">
      <Icon name="chevron" size={18} className="rotate-180" />
    </button>
    <button type="button" onClick={onTitle} disabled={!onTitle} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:hover:bg-transparent">{title}</button>
    <button type="button" aria-label="Next" disabled={nextDisabled} onClick={onNext} className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30">
      <Icon name="chevron" size={18} />
    </button>
  </div>
);

const cell = (selected, today, disabled) =>
  `grid h-9 place-items-center rounded-lg text-sm tnum ${selected ? 'bg-accent font-semibold text-onaccent' : disabled ? 'text-slate-300' : today ? 'font-semibold text-accent-ink ring-1 ring-inset ring-accent hover:bg-accent-tint' : 'text-slate-700 hover:bg-slate-100'}`;

/* ---------------------------------- month ---------------------------------- */

function MonthPanel({ value, min, max, onPick, onDone }) {
  const now = todayISO().slice(0, 7);
  const [year, setYear] = useState(Number((value || now).slice(0, 4)));
  const key = (m) => `${year}-${pad(m + 1)}`;
  const off = (k) => (min && k < min) || (max && k > max);
  return (
    <div>
      <Nav title={year} onPrev={() => setYear((y) => y - 1)} onNext={() => setYear((y) => y + 1)} prevDisabled={Boolean(min) && year <= Number(min.slice(0, 4))} nextDisabled={Boolean(max) && year >= Number(max.slice(0, 4))} />
      <div className="grid grid-cols-3 gap-1.5">
        {MONTHS.map((name, m) => (
          <button key={name} type="button" disabled={off(key(m))} onClick={() => { onPick(key(m)); onDone(); }} className={`${cell(value === key(m), key(m) === now, off(key(m)))} h-11`}>{name}</button>
        ))}
      </div>
      <div className="mt-2 flex justify-end border-t border-slate-100 pt-2">
        <button type="button" disabled={off(now)} onClick={() => { onPick(now); onDone(); }} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-accent-ink hover:bg-accent-tint disabled:opacity-40">This month</button>
      </div>
    </div>
  );
}

export function MonthPicker({ value, onChange, min, max, label = 'Month', placeholder = 'Select month', className, disabled }) {
  return (
    <Shell display={showMonth(value)} placeholder={placeholder} label={label} className={className} disabled={disabled}
      renderPanel={(close) => <MonthPanel value={value} min={min} max={max} onPick={(v) => onChange({ target: { value: v } })} onDone={close} />} />
  );
}

/* ---------------------------------- date ---------------------------------- */

function DatePanel({ value, min, max, required, onPick, onDone }) {
  const today = todayISO();
  const start = value || (max && max < today ? max : today);
  const [ym, setYm] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) });
  const [months, setMonths] = useState(false);
  const shift = (d) => setYm(({ y, m }) => { const t = y * 12 + (m - 1) + d; return { y: Math.floor(t / 12), m: (t % 12) + 1 }; });
  const first = new Date(Date.UTC(ym.y, ym.m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(ym.y, ym.m, 0)).getUTCDate();
  const iso = (d) => `${ym.y}-${pad(ym.m)}-${pad(d)}`;
  const off = (s) => (min && s < min) || (max && s > max);
  const prevEnd = `${ym.y}-${pad(ym.m)}-01`;
  const nextStart = iso(days);

  if (months) {
    return (
      <div>
        <Nav title={ym.y} onPrev={() => setYm((p) => ({ ...p, y: p.y - 1 }))} onNext={() => setYm((p) => ({ ...p, y: p.y + 1 }))} />
        <div className="grid grid-cols-3 gap-1.5">
          {MONTHS.map((name, i) => <button key={name} type="button" onClick={() => { setYm((p) => ({ ...p, m: i + 1 })); setMonths(false); }} className={`${cell(i + 1 === ym.m, false, false)} h-11`}>{name}</button>)}
        </div>
      </div>
    );
  }
  return (
    <div>
      <Nav title={`${FULL[ym.m - 1]} ${ym.y}`} onTitle={() => setMonths(true)} onPrev={() => shift(-1)} onNext={() => shift(1)} prevDisabled={Boolean(min) && min >= prevEnd} nextDisabled={Boolean(max) && max <= nextStart} />
      <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {WEEK.map((w) => <span key={w} className="py-1">{w}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: first }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const s = iso(i + 1);
          return <button key={s} type="button" disabled={off(s)} aria-pressed={value === s} onClick={() => { onPick(s); onDone(); }} className={cell(value === s, s === today, off(s))}>{i + 1}</button>;
        })}
      </div>
      <div className="mt-2 flex justify-between border-t border-slate-100 pt-2">
        {required ? <span /> : <button type="button" onClick={() => { onPick(''); onDone(); }} className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">Clear</button>}
        <button type="button" disabled={off(today)} onClick={() => { onPick(today); onDone(); }} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-accent-ink hover:bg-accent-tint disabled:opacity-40">Today</button>
      </div>
    </div>
  );
}

export function DatePicker({ value, onChange, min, max, required, label = 'Date', placeholder = 'Select date', className, disabled }) {
  return (
    <Shell display={showDate(value)} placeholder={placeholder} label={label} className={className} disabled={disabled}
      renderPanel={(close) => <DatePanel value={value} min={min} max={max} required={required} onPick={(v) => onChange({ target: { value: v } })} onDone={close} />} />
  );
}

/* ----------------- labelled versions with the same look as <Field> ----------------- */

const wrap = 'block text-sm font-medium text-slate-600';
const fieldClass = '!mt-1.5 !rounded-lg !px-3.5 !py-2.5 !text-base';

export const DateField = ({ label, required, ...props }) => (
  <div className={`${wrap} relative`}>
    {label}
    <div className="mt-1.5"><DatePicker label={label} required={required} className={fieldClass.replace('!mt-1.5 ', '')} {...props} /></div>
    {required && <input tabIndex={-1} aria-hidden="true" required value={props.value ?? ''} onChange={() => {}} className="sr-only" />}
  </div>
);

export const MonthField = ({ label, ...props }) => (
  <div className={wrap}>
    {label}
    <div className="mt-1.5"><MonthPicker label={label} className={fieldClass.replace('!mt-1.5 ', '')} {...props} /></div>
  </div>
);
