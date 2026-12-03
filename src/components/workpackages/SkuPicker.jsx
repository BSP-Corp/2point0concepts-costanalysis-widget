import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import AutoText from '../common/AutoText.jsx';

/* Searchable SKU picker for large lists (Widget.get_sku_options → skus[]).
   Renders at most LIMIT rows; typing filters by SKU, item name and description so any record stays reachable.
   The list is position:fixed so the scrolling table never clips it. */
const LIMIT = 50;
const textOf = (s) => [s.display_value, s.item_name, s.description].filter(Boolean).join(' ').toLowerCase();

// valueLabel: the product name, shown when the product has no SKU code and the list is not loaded.
function SkuPicker({ skus, value, valueLabel, selectedId, disabled, placeholder, loading, onPick, onClear }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);
  const box = useRef(null);
  const input = useRef(null);

  const all = skus || [];
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    const words = q.split(/\s+/);
    return all.filter((s) => { const t = textOf(s); return words.every((w) => t.includes(w)); });
  }, [all, query]);
  const shown = matches.slice(0, LIMIT);
  // The selected product, matched by record ID (an empty SKU# must never mark products without a SKU# as selected).
  const isCurrent = (s) => (selectedId ? String(s.ID) === String(selectedId) : !!value && s.display_value === value);
  const current = all.find(isCurrent);
  const shownValue = value || (current ? current.item_name || current.description || '' : '') || valueLabel || '';
  const hasValue = !!(selectedId || value);

  const place = () => {
    if (!input.current) return;
    const r = input.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    setPos({ left: r.left, width: Math.max(r.width, 340), top: below > 260 ? r.bottom + 4 : null, bottom: below > 260 ? null : window.innerHeight - r.top + 4 });
  };
  useLayoutEffect(() => { if (open) place(); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const onMove = () => place();
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => { document.removeEventListener('mousedown', onDoc); window.removeEventListener('scroll', onMove, true); window.removeEventListener('resize', onMove); };
  }, [open]);
  // Nothing is highlighted on opening (only the selected product, if any) until the user moves or types.
  useEffect(() => { setActive(query ? 0 : shown.findIndex(isCurrent)); }, [query, open]);   // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (s) => { onPick(s); setOpen(false); setQuery(''); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { if (open && shown[active]) { e.preventDefault(); pick(shown[active]); } }
    else if (e.key === 'Escape') { setOpen(false); setQuery(''); }
  };

  return (
    <div className="sku-picker" ref={box}>
      {/* the field and its × are flex siblings: the × sits beside the box, never on top of the text */}
      <div className="pick-field">
        <AutoText ref={input} className={'cell-input sku-input' + (hasValue ? '' : ' is-empty')} disabled={disabled}
          value={open ? query : shownValue} placeholder={disabled ? placeholder : hasValue ? '' : (loading ? 'Loading SKUs…' : 'Search SKUs')}
          aria-label="SKU" role="combobox" aria-expanded={open} aria-autocomplete="list"
          onFocus={() => { if (!disabled) setOpen(true); }} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onKeyDown={onKey} />
      </div>
      {hasValue && !disabled && (
        <button type="button" className="sku-clear" title="Clear SKU" aria-label="Clear SKU" onMouseDown={(e) => { e.preventDefault(); onClear(); setQuery(''); }}>×</button>
      )}
      {open && pos && !disabled && (
        <div className="sku-pop" role="listbox" style={{ left: pos.left, width: pos.width, top: pos.top == null ? 'auto' : pos.top, bottom: pos.bottom == null ? 'auto' : pos.bottom }}>
          {loading && !all.length && <div className="sku-empty">Loading SKUs…</div>}
          {!loading && !matches.length && <div className="sku-empty">{all.length ? 'No SKU matches "' + query + '"' : 'No SKU for this selection'}</div>}
          {shown.map((s, i) => (
            <button key={s.ID} type="button" role="option" aria-selected={isCurrent(s)} className={'sku-opt' + (i === active ? ' is-active' : '') + (isCurrent(s) ? ' is-current' : '')}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(s); }}>
              <span className="sku-code">{s.display_value || s.item_name || 'Item without SKU#'}</span>
              <span className="sku-name">{s.item_name || s.description}</span>
            </button>
          ))}
          {matches.length > LIMIT && <div className="sku-more">Showing {LIMIT} of {matches.length} — type to narrow the list</div>}
        </div>
      )}
    </div>
  );
}
export default memo(SkuPicker);
