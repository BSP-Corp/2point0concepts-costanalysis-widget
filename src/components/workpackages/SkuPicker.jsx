import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import AutoText from '../common/AutoText.jsx';

/* Searchable SKU picker for large lists (Widget.get_sku_options → skus[]).
   Renders at most LIMIT rows; typing filters by SKU, item name and description so any record stays reachable.
   The list is position:fixed so the scrolling table never clips it. */
const LIMIT = 50;
const textOf = (s) => [s.display_value, s.model, s.item_name, s.description].filter(Boolean).join(' ').toLowerCase();

// valueLabel: the product name, shown when the product has no SKU code and the list is not loaded.
// search(text) → Promise<skus[]>: when given and there is no list yet (no Brand picked), typing searches the whole Product master on the server.
// label: field name (SKU / Model); primary(s): main text of a row (default the SKU code).
// onFound(s): pick of an item found by the server search while a Brand list is shown (any brand; it refills Category / Type / Brand).
function SkuPicker({ skus, value, valueLabel, selectedId, disabled, placeholder, loading, onPick, onFound, onClear, search, label = 'SKU', primary }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);
  const box = useRef(null);
  const input = useRef(null);

  const remote = !!search && !(skus || []).length;
  const both = !!search && !remote;   // a Brand list is shown, and typing also searches every other item
  // Server list: remote mode = the whole hardware list (empty text) or the typed search, 100 per page, more pages on scroll;
  // with a Brand list (both) = other items matching 2+ typed characters (first page).
  const [found, setFound] = useState({ q: '', list: [], busy: false, page: 1, more: false });
  useEffect(() => {
    if (!search || !open) return undefined;
    const q = query.trim();
    if (both && q.length < 2) { setFound({ q, list: [], busy: false, page: 1, more: false }); return undefined; }
    setFound((f) => ({ ...f, q, busy: true, ...(f.q === q ? {} : { list: [] }) }));
    let alive = true;
    const t = setTimeout(() => {
      search(q, 1).then((r) => { if (alive) setFound({ q, list: (r && r.skus) || [], busy: false, page: 1, more: !!(r && r.has_more) }); })
        .catch((e) => { console.error('[cost-analysis] SKU search unavailable', e); if (alive) setFound({ q, list: [], busy: false, page: 1, more: false }); });
    }, q ? 300 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [query, remote, open]);   // eslint-disable-line react-hooks/exhaustive-deps
  const more = useRef(false);
  const loadMore = () => {
    if (!remote || !found.more || found.busy || more.current) return;
    more.current = true;
    const q = found.q; const next = found.page + 1;
    setFound((f) => ({ ...f, busy: true }));
    search(q, next).then((r) => setFound((f) => (f.q !== q ? f : { ...f, list: [...f.list, ...((r && r.skus) || [])], busy: false, page: next, more: !!(r && r.has_more) })))
      .catch((e) => { console.error('[cost-analysis] SKU list page unavailable', e); setFound((f) => ({ ...f, busy: false, more: false })); })
      .finally(() => { more.current = false; });
  };
  // Model list opened without typing: only items that have a model (blank-model items would show as empty rows).
  const all = remote ? (label === 'Model' && !found.q ? found.list.filter((s) => String(s.model || '').trim()) : found.list) : skus || [];
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || remote) return all;
    const words = q.split(/\s+/);
    return all.filter((s) => { const t = textOf(s); return words.every((w) => t.includes(w)); });
  }, [all, query]);
  const localIds = new Set(all.map((s) => String(s.ID)));
  const others = both && query.trim().length >= 2 ? found.list.filter((s) => !localIds.has(String(s.ID))) : [];
  const shown = remote ? matches : matches.slice(0, LIMIT);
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

  const pick = (s) => { (localIds.has(String(s.ID)) || !onFound ? onPick : onFound)(s); setOpen(false); setQuery(''); };
  const rows = [...shown, ...others];
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, rows.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { if (open && rows[active]) { e.preventDefault(); pick(rows[active]); } }
    else if (e.key === 'Escape') { setOpen(false); setQuery(''); }
  };

  return (
    <div className="sku-picker" ref={box}>
      {/* the field and its × are flex siblings: the × sits beside the box, never on top of the text */}
      <div className="pick-field">
        <AutoText ref={input} className={'cell-input sku-input' + (hasValue ? '' : ' is-empty')} disabled={disabled}
          value={open ? query : shownValue} placeholder={disabled ? placeholder : hasValue ? '' : remote ? 'Select or search model' : (loading ? 'Loading SKUs…' : 'Search SKUs')}
          aria-label={label} role="combobox" aria-expanded={open} aria-autocomplete="list"
          onFocus={() => { if (!disabled) setOpen(true); }} onClick={() => { if (!disabled) setOpen(true); }} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onKeyDown={onKey} />
      </div>
      {hasValue && !disabled && (
        <button type="button" className="sku-clear" title={'Clear ' + label} aria-label={'Clear ' + label} onMouseDown={(e) => { e.preventDefault(); onClear(); setQuery(''); }}>×</button>
      )}
      {open && pos && !disabled && (
        <div className="sku-pop" role="listbox" onScroll={(e) => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight > el.scrollHeight - 80) loadMore(); }} style={{ left: pos.left, width: pos.width, top: pos.top == null ? 'auto' : pos.top, bottom: pos.bottom == null ? 'auto' : pos.bottom }}>
          {remote ? (
            !all.length ? <div className="sku-empty">{found.busy ? (query.trim() ? 'Searching…' : 'Loading the hardware list…') : query.trim() ? 'No item matches "' + query + '" for this country' : 'No items in the hardware list for this country'}</div> : null
          ) : <>
            {loading && !all.length && <div className="sku-empty">Loading SKUs…</div>}
            {!loading && !matches.length && !others.length && <div className="sku-empty">{both && found.busy ? 'Searching all items…' : all.length ? 'No ' + label + ' matches "' + query + '"' : 'No SKU for this selection'}</div>}
          </>}
          {rows.map((s, i) => (<Fragment key={s.ID}>
            {both && i === shown.length && <div className="sku-group">Other items (any category / brand)</div>}
            <button type="button" role="option" aria-selected={isCurrent(s)} className={'sku-opt' + (i === active ? ' is-active' : '') + (isCurrent(s) ? ' is-current' : '')}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(s); }}>
              <span className="sku-code">{(primary && primary(s)) || s.display_value || s.item_name || 'Item without SKU#'}</span>
              <span className="sku-name">{s.item_name || s.description}</span>
              {(remote || i >= shown.length) && <span className="sku-path">{[primary ? s.display_value : s.model, s.category && s.category.display_value, s.type && s.type.display_value, s.brand && s.brand.display_value].filter(Boolean).join(' · ')}</span>}
            </button>
          </Fragment>))}
          {!remote && matches.length > LIMIT && <div className="sku-more">Showing {LIMIT} of {matches.length} — type to narrow the list</div>}
          {remote && all.length > 0 && (found.more || found.busy) && (
            <button type="button" className="sku-more sku-load" onMouseDown={(e) => { e.preventDefault(); loadMore(); }} disabled={found.busy}>
              {found.busy ? 'Loading more…' : 'Showing ' + all.length + ' items · scroll or click to load more'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export default memo(SkuPicker);
