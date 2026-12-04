import { Children, isValidElement, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/*
 * A drop-in for <select> with a search box inside the list. Same props (value, onChange, disabled, required, className,
 * aria-label, <option> children); onChange receives { target: { value, name } } so existing handlers keep working.
 * The list is drawn in a portal so a modal or scrolling card never clips it.
 */
const textOf = (node) => (typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join('') : isValidElement(node) ? textOf(node.props.children) : '');

export default function Select({ value, onChange, children, className = '', disabled, name, id, required, 'aria-label': ariaLabel, title }) {
  const options = useMemo(
    () => Children.toArray(children).filter((c) => isValidElement(c) && c.type === 'option').map((c) => ({ value: String(c.props.value ?? textOf(c.props.children)), label: textOf(c.props.children), disabled: c.props.disabled })),
    [children],
  );
  const current = options.find((o) => o.value === String(value ?? ''));
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [box, setBox] = useState(null);
  const button = useRef(null);
  const panel = useRef(null);
  const search = useRef(null);
  const listId = useId();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const place = () => {
    const r = button.current.getBoundingClientRect();
    const room = window.innerHeight - r.bottom;
    const up = room < 280 && r.top > room;
    setBox({ left: r.left, width: Math.max(r.width, 220), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }), max: Math.min(320, (up ? r.top : room) - 12) });
  };

  const openList = () => {
    if (disabled) return;
    place();
    setQuery('');
    setActive(Math.max(options.findIndex((o) => o.value === String(value ?? '')), 0));
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  const choose = (o) => {
    if (o.disabled) return;
    onChange?.({ target: { value: o.value, name } });
    close();
  };

  useEffect(() => {
    if (!open) return undefined;
    search.current?.focus();
    const outside = (e) => { if (!panel.current?.contains(e.target) && !button.current?.contains(e.target)) close(false); };
    const move = () => place();
    document.addEventListener('mousedown', outside);
    window.addEventListener('resize', move);
    window.addEventListener('scroll', move, true);
    return () => {
      document.removeEventListener('mousedown', outside);
      window.removeEventListener('resize', move);
      window.removeEventListener('scroll', move, true);
    };
  }, [open]);

  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => { panel.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active, open]);

  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); } // do not also close the modal this list sits in
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (shown[active]) choose(shown[active]); }
    else if (e.key === 'Tab') close(false);
  };

  return (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        title={title}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); openList(); } }}
        className={`${className} flex items-center justify-between gap-2 text-left disabled:opacity-60`}
      >
        <span className={`truncate ${current ? '' : 'text-slate-400'}`}>{current?.label ?? (options[0]?.label || 'Select')}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-slate-500"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {required && <input tabIndex={-1} aria-hidden="true" required value={value ?? ''} onChange={() => {}} className="pointer-events-none absolute h-0 w-0 opacity-0" />}
      {open && box && createPortal(
        <div ref={panel} onKeyDown={onKey} style={{ position: 'fixed', zIndex: 80, left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.max }} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sheet">
          <div className="border-b border-slate-100 p-2">
            <input ref={search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" aria-label="Search options" aria-controls={listId} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-accent" />
          </div>
          <ul id={listId} role="listbox" className="min-h-0 flex-1 overflow-y-auto p-1">
            {shown.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">Nothing matches “{query}”</li>}
            {shown.map((o, i) => (
              <li
                key={o.value}
                role="option"
                aria-selected={o.value === String(value ?? '')}
                aria-disabled={o.disabled || undefined}
                data-active={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => { e.preventDefault(); choose(o); }}
                className={`cursor-pointer rounded-lg px-3 py-2 text-sm ${i === active ? 'bg-slate-100' : ''} ${o.value === String(value ?? '') ? 'font-semibold text-accent-ink' : 'text-slate-800'} ${o.disabled ? 'opacity-50' : ''}`}
              >
                {o.label}
              </li>
            ))}
          </ul>
        </div>,
        document.body,
      )}
    </>
  );
}
