import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getVendors } from '../../api/source.js';
import AutoText from '../common/AutoText.jsx';

/* Vendor lookup (Vendor master, 200+ records): a compact searchable popover, never a native full-screen menu.
   Loads 200 vendors per page from Creator; scrolling to the end loads the next page, typing searches on the server. */
// onClear: removes the selected vendor (red ×), nothing else.
function VendorPicker({ value, onPick, onClear, disabled }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [cursor, setCursor] = useState(null);   // server resume position (next_cursor)
  const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);
  const box = useRef(null);
  const input = useRef(null);
  const run = useRef(0);

  const load = (q, p, cur) => {
    const mine = ++run.current;
    setBusy(true); setFailed(false);
    getVendors(q, p, p === 1 ? 0 : cur)
      .then((r) => {
        if (mine !== run.current) return;
        setItems((cur) => (p === 1 ? r.vendors || [] : [...cur, ...(r.vendors || [])]));
        setPage(p); setCursor(r.next_cursor != null ? r.next_cursor : null); setMore(!!r.has_more); setBusy(false);
      })
      .catch((e) => { console.error('[cost-analysis] vendors unavailable', e); if (mine === run.current) { setBusy(false); setFailed(true); } });
  };
  // Search: debounced, always from page 1.
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => load(query, 1), query ? 250 : 0);
    return () => clearTimeout(t);
  }, [open, query]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setActive(0); }, [query, open]);

  const place = () => {
    if (!input.current) return;
    const r = input.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    const width = Math.min(320, window.innerWidth - 24);
    const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
    setPos({ left, width, top: below > 300 ? r.bottom + 6 : null, bottom: below > 300 ? null : window.innerHeight - r.top + 6 });
  };
  useLayoutEffect(() => { if (open) place(); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (box.current && !box.current.contains(e.target)) { setOpen(false); setQuery(''); } };   // closing clears the search, so the next open lists the default vendors
    const onMove = (e) => { if (!(e && e.target && e.target.closest && e.target.closest('.vendor-pop'))) place(); };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => { document.removeEventListener('mousedown', onDoc); window.removeEventListener('scroll', onMove, true); window.removeEventListener('resize', onMove); };
  }, [open]);

  // Every click / focus opens the lookup on the default list (first 50 vendors, no search). A click is needed besides focus:
  // after a vendor is picked or removed the input keeps focus, so onFocus alone never fires again.
  const openList = () => { if (disabled) return; if (!open) setQuery(''); setOpen(true); };
  const pick = (v) => { onPick(v); setOpen(false); setQuery(''); };
  const onScroll = (e) => {
    const el = e.currentTarget;
    if (more && !busy && el.scrollTop + el.clientHeight >= el.scrollHeight - 40) load(query, page + 1, cursor);
  };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { if (open && items[active]) { e.preventDefault(); pick(items[active]); } }
    else if (e.key === 'Escape') { setOpen(false); setQuery(''); }
  };

  return (
    <div className="vendor-picker" ref={box}>
      {/* the field (with its caret) and the × are flex siblings: the × sits beside the box, never on top of the text */}
      <div className="pick-field">
        <AutoText ref={input} className={'cell-input vendor-input' + (value ? '' : ' is-empty')} disabled={disabled}
          value={open ? query : value || ''} placeholder={value && !open ? '' : 'Search vendor'}
          aria-label="Vendor" role="combobox" aria-expanded={open} aria-autocomplete="list"
          onFocus={openList} onClick={openList} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onKeyDown={onKey} />
        <span className="vendor-caret" aria-hidden="true" />
      </div>
      {value && onClear && !disabled && (
        <button type="button" className="vendor-clear" title="Remove vendor" aria-label="Remove vendor" onMouseDown={(e) => { e.preventDefault(); onClear(); setOpen(false); setQuery(''); }}>×</button>
      )}
      {open && pos && (
        <div className="vendor-pop" role="listbox" onScroll={onScroll}
          style={{ left: pos.left, width: pos.width, top: pos.top == null ? 'auto' : pos.top, bottom: pos.bottom == null ? 'auto' : pos.bottom }}>
          {items.map((v, i) => (
            <button key={v.ID} type="button" role="option" aria-selected={v.display_value === value}
              className={'vendor-opt' + (i === active ? ' is-active' : '') + (v.display_value === value ? ' is-current' : '')}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(v); }}>
              {v.display_value}
            </button>
          ))}
          {busy && <div className="vendor-note">Loading vendors…</div>}
          {!busy && failed && <div className="vendor-note">Vendors could not be loaded.</div>}
          {!busy && !failed && !items.length && <div className="vendor-note">{query ? 'No vendor matches "' + query + '"' : 'No vendors'}</div>}
        </div>
      )}
    </div>
  );
}
export default memo(VendorPicker);
