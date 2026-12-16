import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

/* Dropdown used everywhere instead of a native <select> (the native Mac menu can cover the whole screen).
   Compact popover next to the field, max 260px with internal scroll, search box for longer lists, keyboard support.
   options: [{ value, label }]. onChange(value) gets the option's value — the same value the old <select> gave. */
const SEARCH_FROM = 8;

function PopSelect({ value, options, onChange, placeholder = 'Select', disabled, loading, label, className = 'cell-input', minWidth = 220, maxWidth = 340, valueLabel }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);
  const box = useRef(null);
  const trigger = useRef(null);
  const list = useRef(null);
  const all = options || [];
  const current = all.find((o) => String(o.value) === String(value));
  const searchable = all.length >= SEARCH_FROM;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? all.filter((o) => String(o.label).toLowerCase().includes(q)) : all;
  }, [all, query]);

  const place = () => {
    if (!trigger.current) return;
    const r = trigger.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    const width = Math.min(Math.max(r.width, minWidth), Math.max(340, maxWidth), window.innerWidth - 24);
    const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
    setPos({ left, width, top: below > 300 ? r.bottom + 6 : null, bottom: below > 300 ? null : window.innerHeight - r.top + 6 });
  };
  useLayoutEffect(() => { if (open) place(); }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const onMove = (e) => { if (!(e && e.target && e.target.closest && e.target.closest('.lookup-pop'))) place(); };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => { document.removeEventListener('mousedown', onDoc); window.removeEventListener('scroll', onMove, true); window.removeEventListener('resize', onMove); };
  }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) { setQuery(''); return; }
    const i = shown.findIndex((o) => String(o.value) === String(value));
    setActive(i >= 0 ? i : 0);
  }, [open, query]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {   // keep the highlighted option visible
    const el = list.current && list.current.querySelector('.lookup-opt.is-active');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const pick = (o) => { if (o.disabled) return; setOpen(false); if (String(o.value) !== String(value)) onChange(o.value); if (trigger.current) trigger.current.focus(); };
  const onKey = (e) => {
    if (disabled) return;
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setOpen(true); return; }
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[active]) pick(shown[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
  };

  // valueLabel: the saved name, shown when it is not (or not yet) in the options (e.g. a record made inactive in Creator)
  const text = current ? current.label : valueLabel || (loading && !all.length ? 'Loading…' : disabled ? '—' : placeholder);
  return (
    <div className="lookup-picker" ref={box} onKeyDown={onKey}>
      <button ref={trigger} type="button" className={className + ' lookup-trigger' + (current || valueLabel ? '' : ' is-empty')} disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-label={label} title={current ? current.label : valueLabel || undefined}
        onClick={() => setOpen((o) => !o)}>
        <span className="lookup-text">{text}</span>
        <span className="lookup-caret" aria-hidden="true" />
      </button>
      {open && pos && (
        <div className="lookup-pop" role="listbox" aria-label={label} ref={list}
          style={{ left: pos.left, width: pos.width, top: pos.top == null ? 'auto' : pos.top, bottom: pos.bottom == null ? 'auto' : pos.bottom }}>
          {searchable && (
            <input className="lookup-search" autoFocus value={query} placeholder={'Search ' + (label || '').toLowerCase()} aria-label={'Search ' + (label || '')}
              onChange={(e) => setQuery(e.target.value)} />
          )}
          {shown.map((o, i) => (
            <button key={o.value} type="button" role="option" aria-selected={String(o.value) === String(value)}
              className={'lookup-opt' + (i === active ? ' is-active' : '') + (String(o.value) === String(value) ? ' is-current' : '') + (o.disabled ? ' is-disabled' : '')}
              aria-disabled={o.disabled || undefined} title={o.disabled ? o.hint : undefined}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(o); }}>
              {o.label}
            </button>
          ))}
          {!shown.length && <div className="lookup-note">{loading ? 'Loading…' : query ? 'No match for "' + query + '"' : 'No options'}</div>}
        </div>
      )}
    </div>
  );
}
export default memo(PopSelect);
