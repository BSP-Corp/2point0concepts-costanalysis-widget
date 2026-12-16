import { memo, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { lineMath, workPackageTotals, marginBand } from '../../lib/calc.js';
import { pct, avCode, yearsText } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import { useLineFields, isIncomplete } from './lineFields.jsx';
import { DeleteButton } from './WpCard.jsx';
import { createPortal } from 'react-dom';
import ScopeDev from './ScopeDev.jsx';
import DocLink from './DocLink.jsx';

/* Work Packages as one editable sheet: every Cost Line Item shows all its details in the main view and is edited in place
   (no popup). A row shows its values; clicking a cell turns that row into the same controls the line editor used
   (Vendor, Category → Type → Brand → SKU cascade, UoM, numbers) and focuses the clicked one. Only one row is live at a time,
   so the sheet loads the product lists for that row only. Edits go straight to the version's unsaved changes. */
const txt = (v) => String(v == null ? '' : v).trim();
const COLS = [
  { key: 'vendor', label: 'Vendor', w: 140, pick: true, show: (l) => l.vendor },
  { key: 'category', label: 'Category', w: 150, pick: true, show: (l) => l.category },
  { key: 'type', label: 'Type', w: 140, pick: true, show: (l) => l.type },
  { key: 'brand', label: 'Brand', w: 120, pick: true, show: (l) => l.brand },
  { key: 'model', label: 'Model #', w: 170, show: (l) => l.model },
  { key: 'sku', label: 'SKU #', w: 130, pick: true, show: (l) => l.sku || l.skuName },
  { key: 'description', label: 'Item Description', w: 300, show: (l) => l.description },
  { key: 'uom', label: 'Unit of Measurement', w: 150, pick: true, show: (l) => l.uom },
  { key: 'division', label: 'Division', w: 140, pick: true, show: (l) => l.division },
  { key: 'qty', label: 'Qty', w: 80, n: true, edit: true },
  { key: 'markup', label: 'Mark Up', w: 76, n: true, edit: true, show: (l) => pct(l.markup) },
  { key: 'unitCost', label: 'Unit Cost', w: 104, n: true, money: (l) => l.unitCost },
  { key: 'unitPrice', label: 'Unit Price', w: 104, n: true, money: (l) => l.unitPrice },
  { key: 'unitProfit', label: 'Unit Profit', w: 96, n: true, ro: true, money: (l, m) => m.unitProfit },
  { key: 'totalCost', label: 'Total Cost', w: 104, n: true, ro: true, money: (l, m) => m.totalCost, sum: 'cost' },
  { key: 'total', label: 'Total Price', w: 110, n: true, strong: true, money: (l, m) => m.totalPrice, sum: 'price' },
  { key: 'totalProfit', label: 'Total Profit', w: 104, n: true, ro: true, money: (l, m) => m.totalProfit, sum: 'profit' },
  { key: 'margin', label: '% Margin', w: 84, n: true, ro: true, sum: 'margin' },
  { key: 'ext', label: 'Ext. Warranty', w: 104, n: true, show: (l) => yearsText(Math.max(0, Math.round(Number(l.extendedWarranty) || 0)), '0 Years') },
  // Item documents from the hardware list (read-only; a click downloads the file)
  { key: 'spec', label: 'Spec Sheet', w: 150, ro: true, doc: 'specSheet', field: 'Spec_Sheet' },
  { key: 'cert', label: 'Certifications', w: 150, ro: true, doc: 'certifications', field: 'Certifications' }
];
const TOTAL_COLS = COLS.length;   // toggleable columns (WP and Edit always show)
// Every column is shown each time the widget opens; hiding is for this visit only (not saved in the browser),
// so a column hidden earlier (e.g. Category, which the product pick starts from) can never block adding lines.
const HIDE_KEY = 'ca.lineGrid.hidden';
const readHidden = () => { try { localStorage.removeItem(HIDE_KEY); } catch (e) { /* not available */ } return []; };

// One cell as shown when the row is not being edited.
function ShowCell({ c, l, m, money }) {
  if (c.key === 'margin') { const b = marginBand(m.margin); return <span className={'lg-mg tone-' + (b ? b.key : 'none')}>{pct(m.margin)}</span>; }
  if (c.doc) return <DocLink productId={l.productId || (l.ids && l.ids.sku)} value={l[c.doc]} field={c.field} />;
  if (c.money) return money.fmt(c.money(l, m));
  if (c.key === 'qty') return <>{l.quantity}</>;
  const v = c.show ? c.show(l) : '';
  return txt(v) ? <span className="lg-txt" title={String(v)}>{v}</span> : null;
}

// The live row: the line editor's controls, each in its column.
function LiveCells({ l, cols, onEdit, onPatch, money, focusCol }) {
  // Opening a row only reads the lists: an ID-only sync on an untouched saved line is not an edit.
  const patch = (id, p) => { const k = Object.keys(p); if (!l.isNew && !l.isEditing && k.length === 1 && k[0] === 'ids') return; onPatch(id, p); };
  const { C, m, skuHint, listError } = useLineFields(l, onEdit, patch, false);
  const box = useRef(null);
  useEffect(() => {
    if (!focusCol) return undefined;
    const t = requestAnimationFrame(() => {
      const cell = box.current && box.current.parentElement && box.current.parentElement.querySelector('[data-col="' + focusCol + '"]');
      const el = cell && cell.querySelector('input:not([disabled]),textarea,button:not([disabled])');
      if (!el) return;
      el.focus();
      if (el.tagName === 'BUTTON' || COLS.find((c) => c.key === focusCol && c.pick)) el.click();
    });
    return () => cancelAnimationFrame(t);
  }, [focusCol]);
  return <>
    <span ref={box} hidden />
    {cols.map((c) => (
      <td key={c.key} data-col={c.key} className={'lg-c is-live' + (c.n ? ' n' : '') + (c.ro ? ' ro' : '')}>
        {c.ro ? <ShowCell c={c} l={l} m={m} money={money} /> : C[c.key]}
        {c.key === 'category' && listError}
        {c.key === 'sku' && skuHint}
      </td>
    ))}
  </>;
}

function Row({ l, no, cols, live, focusCol, money, flash, readOnly, onOpen, onEdit, onPatch, onRemove, onRevert }) {
  const m = lineMath(l);
  const ref = useRef(null);
  useEffect(() => { if (flash === l.id && ref.current) ref.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [flash, l.id]);
  const label = 'line item ' + (l.sku || l.skuName || l.description || no);
  const open = (ev) => { if (readOnly || live || ev.target.closest('button,a')) return; const td = ev.target.closest('[data-col]'); onOpen(l.id, td ? td.getAttribute('data-col') : ''); };
  const bad = (l.isNew || l.isEditing) && isIncomplete(l);
  return (
    <tr ref={ref} onClick={open} className={'lg-row' + (live ? ' is-live' : '') + (l.isNew ? ' is-new' : l.isEditing ? ' is-edited' : '') + (flash === l.id ? ' is-flash' : '') + (bad ? ' is-bad' : '')}>
      <td className="lg-wp" title={bad ? 'Add a SKU or an item description, and a quantity above 0.' : undefined}>
        <span>{no}</span>
        {l.isNew ? <i className="lg-flag new" title="New, not saved yet" /> : l.isEditing ? <i className="lg-flag edit" title="Edited, not saved yet" /> : null}
      </td>
      {live ? <LiveCells l={l} cols={cols} onEdit={onEdit} onPatch={onPatch} money={money} focusCol={focusCol} />
        : cols.map((c) => (
          <td key={c.key} data-col={c.key} className={'lg-c' + (c.n ? ' n' : '') + (c.ro ? ' ro' : '') + (c.pick && !readOnly ? ' pick' : '')}>
            <ShowCell c={c} l={l} m={m} money={money} />{c.pick && !readOnly && <Icon name="chevron" size={13} />}
          </td>
        ))}
      <td className="lg-acts">
        {!readOnly && <>
          {!l.isNew && l.isEditing && <button type="button" className="row-tool" onClick={() => onRevert(l.id)} aria-label={'Revert ' + label} title="Revert to the saved values"><Icon name="undo" size={13} /></button>}
          <DeleteButton label={label} onDelete={() => onRemove(l.id)} />
        </>}
      </td>
    </tr>
  );
}

// AV package name typed in place: Enter or leaving the field renames it (Esc puts it back).
function NameInput({ wp, onRename, readOnly }) {
  const [name, setName] = useState(wp.name);
  const [msg, setMsg] = useState('');
  useEffect(() => { setName(wp.name); }, [wp.name]);
  const commit = () => {
    if (name.trim() === wp.name) { setName(wp.name); setMsg(''); return; }
    const err = onRename(wp.id, name);
    if (err) { setMsg(err); setName(wp.name); } else setMsg('');
  };
  return (
    <span className="lg-name">
      <input className="lg-name-input" value={name} disabled={readOnly} maxLength={120} aria-label="AV package name" placeholder="Work package name"
        onChange={(ev) => setName(ev.target.value)} onBlur={commit}
        onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); if (ev.key === 'Escape') { setName(wp.name); setMsg(''); } }} />
      {msg && <span className="lg-name-msg">{msg}</span>}
    </span>
  );
}

// Drag preview: a labelled card follows the pointer instead of the browser's faint row snapshot.
function dragGhost(e, text) {
  try {
    const el = document.createElement('div');
    el.className = 'lg-ghost';
    el.textContent = text;
    document.body.appendChild(el);
    e.dataTransfer.setDragImage(el, 16, 16);
    setTimeout(() => el.remove(), 0);
  } catch (err) { /* browser default preview */ }
}

function Group({ g, cols, span, closed, onToggle, money, liveId, focusCol, flash, readOnly, onOpen, onAdd, onEdit, onPatch, onRemove, onRevert, onRename, onRemovePackage, drag }) {
  const { wp, lines } = g;
  const t = useMemo(() => workPackageTotals(lines), [lines]);
  const band = marginBand(t.margin);
  const changed = lines.filter((l) => l.isNew || l.isEditing).length;
  const code = avCode(wp.code);
  const [scopeOpen, setScopeOpen] = useState(false);
  const at = cols.findIndex((c) => c.sum);
  const lead = at < 0 ? cols.length : at;
  const sums = { cost: money.fmt(t.cost), price: money.fmt(t.price), profit: money.fmt(t.profit), margin: t.price ? pct(t.margin) : '—' };
  return <>
    <tr className="lg-spacer"><td colSpan={span + 1} /></tr>
    <tr className="lg-group">
      <td colSpan={1 + lead}>
        <div className="lg-group-in">
          {drag && (
            <span className="lg-grip" draggable title="Drag to reorder this AV package" aria-label={'Reorder AV package ' + wp.name} role="button" tabIndex={0}
              onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', wp.id); } catch (err) { /* IE */ } dragGhost(e, code + ' · ' + (wp.name || 'AV package') + ' · ' + lines.length + ' line(s)'); drag.start(wp.id); }}
              onDragEnd={() => drag.end()}
              onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); drag.step(wp.id, e.key === 'ArrowUp' ? -1 : 1); } }}>⋮⋮</span>
          )}
          {drag && (
            <span className="lg-move">
              <button type="button" disabled={drag.first === wp.id} onClick={() => drag.step(wp.id, -1)} title="Move this AV package up" aria-label={'Move ' + wp.name + ' up'}>▲</button>
              <button type="button" disabled={drag.last === wp.id} onClick={() => drag.step(wp.id, 1)} title="Move this AV package down" aria-label={'Move ' + wp.name + ' down'}>▼</button>
            </span>
          )}
          <span className="lg-code">{code}</span>
          <NameInput wp={wp} onRename={onRename} readOnly={readOnly} />
          <button type="button" className={'lg-toggle' + (closed ? ' is-closed' : '')} onClick={() => onToggle(wp.id)} aria-expanded={!closed}
            aria-label="Show or hide lines" title={closed ? 'Show the line items' : 'Hide the line items'}><Icon name="chevron" size={12} /></button>
          {!readOnly && <button type="button" className="lg-btn" onClick={() => onAdd(wp)}>+ Add line</button>}
          <button type="button" className={'lg-scope' + (scopeOpen ? ' on' : '')} onClick={() => setScopeOpen((v) => !v)} title="Open the scope of work for this package"><Icon name="file" size={10} />Scope of Work</button>
          {!readOnly && (
            <button type="button" className="row-tool lg-remove-pkg" onClick={() => onRemovePackage(wp.id)}
              title={lines.length ? 'Remove this AV package and its ' + lines.length + ' line item(s) (saved with Update Changes; Discard brings it back)' : 'Remove this AV package'}
              aria-label={'Remove AV package ' + wp.name}><Icon name="x" size={13} /></button>
          )}
          {changed > 0 && <span className="wl-pending">{changed} unsaved</span>}
        </div>
      </td>
      {cols.slice(lead).map((c) => <td key={c.key} className={'n lg-sum' + (c.sum === 'margin' ? ' tone-' + (band ? band.key : 'none') : '')}>{c.sum ? sums[c.sum] : ''}</td>)}
      <td />
    </tr>
    {scopeOpen && createPortal(<ScopeDev code={code} name={wp.name} onClose={() => setScopeOpen(false)} />, document.body)}
    {!closed && (lines.length ? lines.map((l, i) => (
      <Row key={l.id} l={l} no={code + '-' + (i + 1)} cols={cols} live={liveId === l.id} focusCol={liveId === l.id ? focusCol : ''} money={money} flash={flash}
        readOnly={readOnly} onOpen={onOpen} onEdit={onEdit} onPatch={onPatch} onRemove={onRemove} onRevert={onRevert} />
    )) : (
      <tr className="lg-empty"><td /><td colSpan={span}>
        {wp.isNew ? 'New AV package — add its first Cost Line Item. The package is saved with its Cost Line Items.' : 'No costing line items added yet.'}
        {!readOnly && <button type="button" className="link-add" onClick={() => onAdd(wp)}><Icon name="plus" size={13} />Add line</button>}
      </td></tr>
    ))}
  </>;
}

function ColumnsMenu({ hidden, setHidden }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);
  const flip = (k) => setHidden((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]));
  // The list is placed on the screen (position fixed), so the panel never cuts it off; it opens upward when
  // there is more room above, and scrolls inside when the screen is short.
  const [pos, setPos] = useState(null);
  useEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const b = box.current && box.current.firstChild; if (!b) return;
      const r = b.getBoundingClientRect(); const vh = window.innerHeight; const below = vh - r.bottom - 12; const above = r.top - 12;
      const up = below < 260 && above > below;
      setPos({ position: 'fixed', right: Math.max(8, window.innerWidth - r.right), maxHeight: Math.max(160, (up ? above : below) - 6),
        ...(up ? { bottom: vh - r.top + 6, top: 'auto' } : { top: r.bottom + 6 }) });
    };
    place();
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open]);
  return (
    <span className="lg-cols" ref={box}>
      <button type="button" className="lg-head-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Columns · {TOTAL_COLS - hidden.length}/{TOTAL_COLS}<Icon name="chevron" size={13} />
      </button>
      {open && (
        <span className="lg-cols-pop" role="menu" style={pos || undefined}>
          {COLS.map((c) => (
            <label key={c.key} className="lg-cols-opt"><input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => flip(c.key)} />{c.label}</label>
          ))}
          {hidden.length > 0 && <button type="button" className="link-retry" onClick={() => setHidden([])}>Show all</button>}
        </span>
      )}
    </span>
  );
}

function LineGrid({ groups, flash, readOnly, newPackage, onAddLine, onEditLine, onPatchLine, onRemoveLine, onCancelEdit, onRenamePackage, onRemovePackage, onReorderPackage }) {
  const money = useMoney();
  const [hidden, setHiddenState] = useState(readHidden);
  const setHidden = (fn) => setHiddenState((h) => { return typeof fn === "function" ? fn(h) : fn; });
  const cols = COLS.filter((c) => !hidden.includes(c.key));
  const [closed, setClosed] = useState({});
  const allClosed = groups.length > 0 && groups.every((g) => closed[g.wp.id]);
  const [live, setLive] = useState({ id: '', col: '' });
  useEffect(() => { if (readOnly) setLive({ id: '', col: '' }); }, [readOnly]);
  // Add line: the new line opens for editing as soon as it is in the list.
  const pending = useRef(null);
  const lineIds = groups.map((g) => g.lines.map((l) => l.id).join(',')).join('|');
  // Drag-and-drop reorder of AV packages (2PO-I110): drop a package header on another one; ↑/↓ on the grip moves it by one.
  const [dragId, setDragId] = useState('');
  const [overId, setOverId] = useState('');
  const drag = readOnly || !onReorderPackage || groups.length < 2 ? null : {
    id: dragId, over: overId, first: groups[0].wp.id, last: groups[groups.length - 1].wp.id, start: setDragId, setOver: (id) => id !== overId && setOverId(id),
    end: () => { setDragId(''); setOverId(''); },
    drop: (id) => { if (dragId && dragId !== id) onReorderPackage(dragId, id); setDragId(''); setOverId(''); },
    step: (id, d) => { const i = groups.findIndex((g) => g.wp.id === id); const t = groups[i + d]; if (t) onReorderPackage(id, t.wp.id); }
  };
  useEffect(() => {
    const job = pending.current;
    if (!job) return;
    const g = groups.find((x) => x.wp.id === job.wpId);
    const hit = g && g.lines.find((l) => l.isNew && !job.before.has(l.id));
    if (!hit) return;
    pending.current = null;
    setLive({ id: hit.id, col: 'vendor' });
  }, [lineIds]);   // eslint-disable-line react-hooks/exhaustive-deps
  const add = (wp) => {
    if (readOnly) return;
    const g = groups.find((x) => x.wp.id === wp.id);
    pending.current = { wpId: wp.id, before: new Set(g ? g.lines.map((l) => l.id) : []) };
    setClosed((c) => ({ ...c, [wp.id]: false }));
    onAddLine(wp.id);
  };
  const width = 78 + cols.reduce((s, c) => s + c.w, 0) + 70;
  return (
    <section className="panel lg-panel">
      <div className="lg-bar">
        <h3>Work Packages</h3>
        <span className="lg-bar-acts">
          <button type="button" className="lg-head-btn" onClick={() => setClosed(allClosed ? {} : Object.fromEntries(groups.map((g) => [g.wp.id, true])))}>
            <span className={'lg-caret' + (allClosed ? ' is-closed' : '')}><Icon name="chevron" size={13} /></span>{allClosed ? 'Expand All' : 'Collapse All'}
          </button>
          <ColumnsMenu hidden={hidden} setHidden={setHidden} />
          {readOnly ? <span className="ro-tag"><Icon name="lock" size={13} />Approved · read-only</span> : newPackage}
        </span>
      </div>
      <div className="lg-scroll">
        <table className="lg" style={{ width }}>
          <colgroup><col style={{ width: 78 }} />{cols.map((c) => <col key={c.key} style={{ width: c.w }} />)}<col style={{ width: 70 }} /></colgroup>
          <thead>
            <tr>
              <th className="lg-wp">WP</th>
              {cols.map((c) => <th key={c.key} className={c.n ? 'n' : ''} title={c.money ? c.label + ' (' + money.code + ')' : undefined}>{c.label}</th>)}
              <th className="lg-edit-th">Edit</th>
            </tr>
          </thead>
          {groups.map((g, gi) => {
            // The whole package (header + lines) is a drop zone; the blue bar shows where it will land.
            const from = drag && drag.id ? groups.findIndex((x) => x.wp.id === drag.id) : -1;
            const isOver = !!drag && drag.over === g.wp.id && drag.id !== g.wp.id;
            const cls = 'lg-pkg' + (drag && drag.id === g.wp.id ? ' is-drag' : '') + (isOver ? (from < gi ? ' is-drop-after' : ' is-drop-before') : '') + (drag && drag.id ? ' is-dragging' : '');
            return (
            <tbody key={g.wp.id} className={cls}
              onDragOver={drag ? (e) => { if (drag.id) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; drag.setOver(g.wp.id); } } : undefined}
              onDrop={drag ? (e) => { e.preventDefault(); drag.drop(g.wp.id); } : undefined}>
              <Group g={g} cols={cols} span={cols.length + 1} closed={!!closed[g.wp.id]} onToggle={(id) => setClosed((c) => ({ ...c, [id]: !c[id] }))}
                money={money} liveId={live.id} focusCol={live.col} flash={flash} readOnly={readOnly} onOpen={(id, col) => setLive({ id, col })} onAdd={add}
                onEdit={onEditLine} onPatch={onPatchLine} onRemove={onRemoveLine} onRevert={onCancelEdit} onRename={onRenamePackage} onRemovePackage={onRemovePackage} drag={drag} />
            </tbody>
            );
          })}
        </table>
      </div>
      <div className="wp-foot muted small">
        Amounts in {money.code}. Unit cost and unit price are entered in {money.base} (base currency). Changes are kept as unsaved changes; save them with the version bar below.
      </div>
    </section>
  );
}
export default memo(LineGrid);
