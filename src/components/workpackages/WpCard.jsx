import { memo, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { categoryColor } from '../../lib/categories.js';
import { lineMath, workPackageTotals, marginBand, taxTotal } from '../../lib/calc.js';
import { pct, avCode } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import { packageVars, chipVars } from '../../lib/colors.js';
import { isIncomplete } from './lineFields.jsx';
import AutoText from '../common/AutoText.jsx';

const LIMIT = 5;   // lines shown before "Show all"
const initials = (l) => String(l.brand || l.vendor || l.sku || l.description || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?';

// Two clicks: the first asks, the second deletes (resets after 3 s).
export function DeleteButton({ label, onDelete }) {
  const [ask, setAsk] = useState(false);
  useEffect(() => { if (!ask) return undefined; const t = setTimeout(() => setAsk(false), 3000); return () => clearTimeout(t); }, [ask]);
  return (
    <button type="button" className={'row-x' + (ask ? ' is-asking' : '')} onClick={(ev) => { ev.stopPropagation(); if (ask) onDelete(); else setAsk(true); }}
      aria-label={(ask ? 'Confirm delete ' : 'Delete ') + label} title={ask ? 'Click again to delete' : 'Delete this line item'}>
      <Icon name={ask ? 'check' : 'x'} size={14} />
    </button>
  );
}

// One Cost Line Item on one line; clicking it opens the editor (read-only: the details, without edit / delete).
function LineRow({ l, i, money, flash, current, onOpen, onRemove, onRevert, readOnly }) {
  const m = lineMath(l);
  const band = marginBand(m.margin);
  const ref = useRef(null);
  useEffect(() => { if (flash === l.id && ref.current) ref.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [flash, l.id]);
  const label = 'line item ' + (l.sku || l.skuName || l.description || i + 1);
  // Vendor, Brand and Type have their own columns. Title: the product name, else model / description; under it always the SKU code, then the description (or model). Every detail is in the tooltip and the popup.
  const txt = (v) => String(v || '').trim();
  const sku = txt(l.sku);
  const title = txt(l.skuName) || txt(l.model) || txt(l.description) || sku;
  const sub = [txt(l.description), txt(l.model)].find((v) => v && v !== title) || '';
  const details = [['Vendor', l.vendor], ['Category', l.category], ['Type', l.type], ['Brand', l.brand], ['SKU', l.sku || l.skuName], ['Model', l.model], ['Description', l.description]]
    .filter(([, v]) => String(v || '').trim()).map(([k, v]) => k + ': ' + v).join('\n');
  const open = () => onOpen(l, i);
  return (
    <div ref={ref} role="row" tabIndex={0} onClick={open} onKeyDown={(ev) => { if (ev.key === 'Enter' && ev.target === ev.currentTarget) open(); }}
      className={'wl-row' + (l.isNew ? ' is-new' : l.isEditing ? ' is-edited' : '') + (flash === l.id ? ' is-flash' : '') + (current === l.id ? ' is-current' : '')}>
      <div className="wl-item" role="cell" title={details}>
        <span className="wl-av" style={chipVars(categoryColor(l.category))} title={l.category || 'No category'}>{initials(l)}</span>
        <div className="wl-text">
          <div className="wl-title"><b>{title || 'New cost line item'}</b>
            {l.isNew && <span className="new-tag">New</span>}
            {!l.isNew && l.isEditing && <span className="new-tag edit">Edited</span>}
            {(l.isNew || l.isEditing) && isIncomplete(l) && <span className="wl-warn">Incomplete</span>}
          </div>
          <div className="wl-desc">
            <i className="wl-k">SKU</i> {sku || <span className="muted">—</span>}
            {sub && <span className="wl-sub"> · {sub}</span>}
          </div>
        </div>
      </div>
      {[l.vendor, l.brand, l.type].map((v, x) => (
        <span key={x} className="wl-field" role="cell" title={v || ''}>{String(v || '').trim() ? v : <span className="muted">—</span>}</span>
      ))}
      <span className="n wl-qty" role="cell">{l.quantity}<small>{l.uom}</small></span>
      <span className="n wl-opt" role="cell">{money.fmt(l.unitCost)}</span>
      <span className="n wl-opt" role="cell">{pct(l.markup)}</span>
      <span className="n" role="cell">{money.fmt(l.unitPrice)}</span>
      <span className="n strong" role="cell">{money.fmt(m.totalPrice)}</span>
      <span className="n wl-opt" role="cell">{money.fmt(m.totalProfit)}</span>
      <span className="n" role="cell"><span className={'wl-margin tone-' + (band ? band.key : 'none')}>{pct(m.margin)}</span></span>
      <span className="wl-acts" role="cell">
        {readOnly ? (
          <button type="button" className="row-tool" onClick={(ev) => { ev.stopPropagation(); open(); }} aria-label={'View ' + label} title="View this line item"><Icon name="file" size={13} /></button>
        ) : <>
        {!l.isNew && l.isEditing && (
          <button type="button" className="row-tool" onClick={(ev) => { ev.stopPropagation(); onRevert(l.id); }} aria-label={'Revert ' + label} title="Revert to the saved values"><Icon name="undo" size={13} /></button>
        )}
        <button type="button" className="row-tool" onClick={(ev) => { ev.stopPropagation(); open(); }} aria-label={'Edit ' + label} title="Edit this line item"><Icon name="edit" size={13} /></button>
        <DeleteButton label={label} onDelete={() => onRemove(l.id)} />
        </>}
      </span>
    </div>
  );
}

// AV package name: shown as the heading; the pencil opens an inline field (Enter saves, Esc cancels).
// Save applies the name as an unsaved change; it is written to Creator with Update Changes.
function PackageName({ wp, onRename }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(wp.name);
  const [msg, setMsg] = useState('');
  const open = () => { setName(wp.name); setMsg(''); setEditing(true); };
  const close = () => { setEditing(false); setMsg(''); };
  const save = (ev) => {
    if (ev) ev.preventDefault();
    const err = onRename(wp.id, name);
    if (err) { setMsg(err); return; }
    close();
  };
  if (!editing) {
    return (
      <>
        <h3>{wp.name}</h3>
        {onRename && (
          <button type="button" className="wp-rename" onClick={open} title="Rename this AV package" aria-label={'Rename AV package ' + wp.name}><Icon name="edit" size={13} /></button>
        )}
        {wp.renamedFrom && <span className="new-tag renamed-tag" title={'Was: ' + wp.renamedFrom}>Renamed</span>}
      </>
    );
  }
  return (
    <form className="wp-name-form" onSubmit={save}>
      <div className="wp-name-row">
        <AutoText className="cell-input wp-name-input" autoFocus value={name} aria-label="AV package name" maxLength={120}
          onChange={(ev) => { setName(ev.target.value); setMsg(''); }} onKeyDown={(ev) => { if (ev.key === 'Escape') close(); }} />
        <button type="submit" className="btn primary sm">Save</button>
        <button type="button" className="btn outline sm" onClick={close}>Cancel</button>
      </div>
      {msg && <span className="new-package-msg">{msg}</span>}
    </form>
  );
}

// readOnly: approved version — no add, rename, edit or delete.
function WpCard({ wp, lines, index, taxRate, flash, current, onOpenLine, onNewLine, onRemoveLine, onCancelEdit, onRemovePackage, onRenamePackage, readOnly }) {
  const money = useMoney();
  const t = useMemo(() => workPackageTotals(lines), [lines]);
  const taxAmount = useMemo(() => taxTotal(lines, taxRate), [lines, taxRate]);
  const band = marginBand(t.margin);
  const tone = band ? band.key : 'none';
  const changed = lines.filter((l) => l.isNew || l.isEditing).length;
  const [open, setOpen] = useState(false);   // packages start collapsed; the header opens them
  const [all, setAll] = useState(false);
  // A line just saved below the first rows: open the package and show every line so it can be seen.
  useEffect(() => {
    const at = lines.findIndex((l) => l.id === flash);
    if (at >= 0) { setOpen(true); if (at >= LIMIT) setAll(true); }
  }, [flash]);   // eslint-disable-line react-hooks/exhaustive-deps
  const shown = all ? lines : lines.slice(0, LIMIT);
  const add = () => onNewLine(wp, lines.length);
  return (
    <section className={'panel wp-card wl-card' + (open ? ' is-open' : '')} style={packageVars(index)}>
      <div className="wl-head" onClick={(ev) => { if (!ev.target.closest('button,input,form,a,textarea')) setOpen((v) => !v); }}>
        <div className="wl-head-top">
          <button type="button" className="wl-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={(open ? 'Collapse ' : 'Expand ') + wp.name}
            title={open ? 'Hide the line items' : 'Show the line items'}>
            <Icon name="chevron" size={15} />
          </button>
          <div className="wp-id">
            <span className="wp-code">{avCode(wp.code)}</span><PackageName wp={wp} onRename={readOnly ? undefined : onRenamePackage} />
            <span className="muted wl-count">{lines.length} item{lines.length === 1 ? '' : 's'}</span>
            {wp.isNew && <span className="new-tag">New</span>}
            {changed > 0 && <span className="wl-pending">{changed} unsaved</span>}
            {!readOnly && wp.isNew && !lines.some((l) => !l.isNew) && (
              <button type="button" className="row-tool" onClick={() => onRemovePackage(wp.id)} title="Remove this new AV package" aria-label={'Remove AV package ' + wp.name}><Icon name="x" size={13} /></button>
            )}
          </div>
          <div className="wl-figs">
            <span title={'Total cost of this package (' + money.code + ')'}><i>Cost</i><b>{money.fmt(t.cost)}</b></span>
            <span title={'Total price of this package (' + money.code + ')'}><i>Price</i><b>{money.fmt(t.price)}</b></span>
            <span className="wl-tax" title={'Tax: price × entity VAT ' + pct(taxRate) + ' (' + money.code + ')'}><i>Tax</i><b>{money.fmt(taxAmount)}</b></span>
            <span title={'Price − cost (' + money.code + ')'}><i>Profit</i><b>{money.fmt(t.profit)}</b></span>
            <span className={'wl-mg tone-' + tone}><i>Margin <b>{pct(t.margin)}</b></i><span className="wl-bar"><u style={{ width: Math.max(0, Math.min(100, (t.margin || 0) * 2)) + '%' }} /></span></span>
          </div>
          {!readOnly && (
            <button type="button" className="add-line" onClick={add} title={'Add a cost line item to ' + wp.name}>
              <span className="add-line-ico"><Icon name="plus" size={13} /></span>Add Line Item
            </button>
          )}
        </div>
      </div>
      <div className={'wl-body' + (open ? ' is-open' : '')}>
        <div>
          {!lines.length ? (
            <div className="lines-empty">
              <span>{wp.isNew ? 'New AV package — add its first Cost Line Item. The package is saved with its Cost Line Items.' : 'No costing line items added yet.'}</span>
              {!readOnly && <button type="button" className="link-add" onClick={add}><Icon name="plus" size={13} />Add the first cost line item</button>}
            </div>
          ) : (
            <div className="wl-list" role="table" aria-label={'Cost line items of ' + wp.name}>
              <div className="wl-row wl-th" role="row">
                <span role="columnheader" title="SKU (or product name) and Item Description of the Cost Line Item">Item · SKU / Description</span>
                <span role="columnheader" title="Vendor of the Cost Line Item">Vendor</span>
                <span role="columnheader" title="Brand of the Cost Line Item">Brand</span>
                <span role="columnheader" title="Type of the Cost Line Item">Type</span>
                <span className="n" role="columnheader" title="Quantity · Unit of Measurement">Qty</span>
                <span className="n wl-opt" role="columnheader" title={'Unit Cost (' + money.code + ')'}>Unit cost</span>
                <span className="n wl-opt" role="columnheader" title="Mark Up %">Markup</span>
                <span className="n" role="columnheader" title={'Unit Price (' + money.code + ')'}>Unit price</span>
                <span className="n" role="columnheader" title={'Total Price = Qty × Unit price (' + money.code + ')'}>Amount</span>
                <span className="n wl-opt" role="columnheader" title={'Total Profit = Amount − Total Cost (' + money.code + ')'}>Profit</span>
                <span className="n" role="columnheader" title="Margin = Profit ÷ Amount">Margin</span>
                <span role="columnheader" aria-label="Actions" />
              </div>
              {shown.map((l, i) => (
                <LineRow key={l.id} l={l} i={i} money={money} flash={flash} current={current}
                  onOpen={(line, at) => onOpenLine(line, wp, at)} onRemove={onRemoveLine} onRevert={onCancelEdit} readOnly={readOnly} />
              ))}
              {lines.length > LIMIT && (
                <button type="button" className="wl-more" onClick={() => setAll((v) => !v)}>
                  {all ? 'Show fewer' : 'Show all ' + lines.length + ' items (' + (lines.length - LIMIT) + ' more)'}
                </button>
              )}
            </div>
          )}
          {changed > 0 && (
            <div className="wp-foot muted small">
              Amounts in {money.code}. Edited and new line items are entered in {money.base} (base currency) and included in every total and in the quotation PDF; save them with the version bar below.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
export default memo(WpCard);
