import { memo, useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { marginBand, taxRateOf } from '../../lib/calc.js';
import { pct, yearsText, avCode } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import { useDraftLine, useLineFields, isIncomplete } from './lineFields.jsx';

const INCOMPLETE = 'Add a SKU or an item description, and a quantity above 0.';

// Same starting values as a line added with Add Line Item (App addLine).
export const blankLine = (workPackageId) => ({
  id: 'draft', isNew: true, workPackageId, ids: {},
  category: '', type: '', vendor: '', brand: '', model: '', sku: '', productId: '', description: '', uom: '', division: '', warranty: '', extendedWarranty: '',
  quantity: 1, unitCost: 0, markup: 20, unitPrice: 0
});

function Cell({ k, req, ro, children, hint }) {
  return (
    <div className={'dock-row' + (ro ? ' ro' : '')}>
      <span className="dock-k">{k}{req && <i className="req">*</i>}</span>
      <div className="dock-v">{children}{hint}</div>
    </div>
  );
}

// Two clicks: the first asks, the second deletes (resets after 3 s).
function DeleteLine({ onDelete }) {
  const [ask, setAsk] = useState(false);
  useEffect(() => { if (!ask) return undefined; const t = setTimeout(() => setAsk(false), 3000); return () => clearTimeout(t); }, [ask]);
  return (
    <button type="button" className={'btn sm dock-del' + (ask ? ' ask' : '')} onClick={() => (ask ? onDelete() : setAsk(true))}>
      <Icon name="trash" size={13} />{ask ? 'Click again to delete' : 'Delete'}
    </button>
  );
}

/* Add / edit one Cost Line Item in a popup window.
   Product · Pricing · Results & warranty as three label | value grids. Edits a copy: Save applies it, Cancel leaves the line as it was. */
// readOnly (approved version): the same details, every field disabled; only Close.
function LineDock({ start, wp, index, taxRate, onClose, onSave, onDelete, onRevert, readOnly }) {
  const money = useMoney();
  const [l, onEdit, onPatch] = useDraftLine(start);
  const [tried, setTried] = useState(false);
  const { C, m, noItem, noQty, skuHint, listError, years } = useLineFields(l, onEdit, onPatch, tried);
  const isNew = start.id === 'draft';
  const bad = isIncomplete(l);
  const band = marginBand(m.margin);
  const box = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (ev) => { if (ev.key === 'Escape' && !document.querySelector('.lookup-pop,.vendor-pop,.sku-pop,.vendor-confirm')) closeRef.current(); };
    document.addEventListener('keydown', onKey);
    if (box.current) box.current.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const save = () => { if (readOnly) return; setTried(true); if (!bad) onSave(l, start); };
  const title = readOnly ? 'Cost Line Item ' + (index + 1) : isNew ? 'Add Cost Line Item' : 'Edit Cost Line Item ' + (index + 1);
  return (
    <div className="modal-backdrop line-modal-backdrop" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <div className="modal line-modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <div className="modal-head">
          <div>
            <div className="label">{avCode(wp.code)} · {wp.name}</div>
            <h2>{title}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="modal-body dock-body">
          <fieldset className="dock-grid" disabled={!!readOnly}>
            <div className="dock-col">
              <div className="dock-h">Product</div>
              <Cell k="Vendor">{C.vendor}</Cell><Cell k="Category" hint={listError}>{C.category}</Cell><Cell k="Type">{C.type}</Cell><Cell k="Brand">{C.brand}</Cell>
              <Cell k="SKU" hint={skuHint}>{C.sku}</Cell><Cell k="Model">{C.model}</Cell><Cell k="UoM">{C.uom}</Cell>
              <Cell k="Description" hint={noItem && <div className="money-hint warn">Add a SKU or an item description.</div>}>{C.description}</Cell>
            </div>
            <div className="dock-col">
              <div className="dock-h">Pricing</div>
              <Cell k="Qty" req hint={noQty && <div className="money-hint warn">Enter a quantity above 0.</div>}>{C.qty}</Cell>
              <Cell k="Unit cost">{C.unitCost}</Cell><Cell k="Markup %">{C.markup}</Cell><Cell k="Unit price">{C.unitPrice}</Cell>
              <Cell k="Total price">{C.total}</Cell><Cell k="Ext. warranty">{C.ext}</Cell>
            </div>
            <div className="dock-col">
              <div className="dock-h">Results &amp; warranty</div>
              <Cell k="Unit profit" ro>{money.fmt(m.unitProfit)}</Cell>
              <Cell k="Total cost" ro>{money.fmt(m.totalCost)}</Cell>
              <Cell k="Total profit" ro><b>{money.fmt(m.totalProfit)}</b></Cell>
              <Cell k="Margin" ro><span className={'band-text tone-' + (band ? band.key : 'none')}>{pct(m.margin)}</span></Cell>
              <Cell k="Tax" ro>{pct(taxRateOf(l, taxRate))} · {money.fmt(m.totalPrice * taxRateOf(l, taxRate) / 100)}</Cell>
              <Cell k="Warranty" ro>{yearsText(l.warranty, '0 Years')}</Cell>
              <Cell k="Total cover" ro>{yearsText(years.total, '0 Years')}</Cell>
            </div>
          </fieldset>
        </div>
        <div className="modal-foot dock-foot">
          {readOnly ? <>
          <span className="dock-space" />
          <span className="ro-tag"><Icon name="lock" size={13} />Approved version · read-only</span>
          <button type="button" className="btn outline sm" onClick={onClose}>Close</button>
          </> : <>
          {!isNew && <DeleteLine onDelete={() => onDelete(start.id)} />}
          {!isNew && start.isEditing && <button type="button" className="btn outline sm" onClick={() => onRevert(start.id)} title="Discard this line's unsaved changes"><Icon name="undo" size={13} />Revert</button>}
          <span className="dock-space" />
          {tried && bad && <span className="dock-warn"><Icon name="alert" size={13} />{INCOMPLETE}</span>}
          <button type="button" className="btn outline sm" onClick={onClose}>Cancel</button>
          <button type="button" className="btn primary sm dock-save" onClick={save}><Icon name="check" size={13} />{isNew ? 'Add line item' : 'Save changes'}</button>
          </>}
        </div>
      </div>
    </div>
  );
}
export default memo(LineDock);
