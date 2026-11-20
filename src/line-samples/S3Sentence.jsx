/* Sample 3 — Grouped settings popup + quotation list.
   Popup: rounded groups with labels left and values right. Header: a quotation section heading with its figures in a sentence.
   List: lines as they read on a quotation, with dotted leaders. */
import { lineMath } from '../lib/calc.js';
import { useMoney } from '../lib/money.js';
import { pct, yearsText } from '../lib/format.js';
import {
  SampleShell, Modal, PopupFoot, popupTitle, usePopupLine, useLineFields, CatChip, MarginText, StatusTags, RowActions, useFlashScroll, titleOf,
  PackageName, PackageTags, usePackage, Icon
} from './shared.jsx';

/* Popup — Grouped settings: the property grid as rounded groups (like system settings). Labels on the left, values
   aligned to the right edge without boxes; calculated values read as plain right-aligned text. */
function Item({ k, req, ro, children, hint }) {
  return (
    <div className={'gs-row' + (ro ? ' ro' : '')}>
      <span className="gs-k">{k}{req && <i className="ls-req">*</i>}</span>
      <div className="gs-v">{children}{hint}</div>
    </div>
  );
}

function Popup({ start, wp, index, onClose, onSave, onDelete, onRevert }) {
  const ctx = usePopupLine(start);
  const money = useMoney();
  const { C, m, noItem, noQty, skuHint, years } = useLineFields(ctx.l, ctx.onEdit, ctx.onPatch, ctx.tried);
  return (
    <Modal variant="gs-modal" width={960} onClose={onClose} label={wp.code + ' · ' + wp.name} title={popupTitle(ctx, index)}
      footer={<PopupFoot ctx={ctx} start={start} onClose={onClose} onSave={onSave} onDelete={onDelete} onRevert={onRevert} />}>
      <div className="gs">
        <div className="gs-col">
          <h6>Product</h6>
          <div className="gs-group">
            <Item k="Vendor">{C.vendor}</Item><Item k="Category">{C.category}</Item><Item k="Type">{C.type}</Item><Item k="Brand">{C.brand}</Item>
            <Item k="SKU" hint={skuHint}>{C.sku}</Item><Item k="Model">{C.model}</Item><Item k="UoM">{C.uom}</Item>
          </div>
          <h6>Item description</h6>
          <div className="gs-group"><div className="gs-desc">{C.description}{noItem && <div className="money-hint warn">Add a SKU or an item description.</div>}</div></div>
        </div>
        <div className="gs-col">
          <h6>Pricing</h6>
          <div className="gs-group">
            <Item k="Qty" req hint={noQty && <div className="money-hint warn">Enter a quantity above 0.</div>}>{C.qty}</Item>
            <Item k="Unit cost">{C.unitCost}</Item><Item k="Markup %">{C.markup}</Item><Item k="Unit price">{C.unitPrice}</Item><Item k="Total price">{C.total}</Item>
          </div>
          <h6>Calculated</h6>
          <div className="gs-group">
            <Item k="Unit profit" ro>{money.fmt(m.unitProfit)}</Item><Item k="Total cost" ro>{money.fmt(m.totalCost)}</Item>
            <Item k="Total profit" ro><b>{money.fmt(m.totalProfit)}</b></Item><Item k="Margin" ro><MarginText margin={m.margin} /></Item>
          </div>
          <h6>Warranty</h6>
          <div className="gs-group">
            <Item k="Warranty" ro>{yearsText(ctx.l.warranty, '0 Years')}</Item>
            <Item k="Ext. warranty" hint={years.total > 0 && <span className="gs-note">Total {yearsText(years.total)}</span>}>{C.ext}</Item>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Line({ l, i, flash, current, onEdit, onRemove }) {
  const money = useMoney();
  const m = lineMath(l);
  const ref = useFlashScroll(flash, l.id);
  return (
    <div ref={ref} className={'q3-row' + (l.isNew ? ' is-new' : l.isEditing ? ' is-edited' : '') + (flash === l.id ? ' ls-flash' : '') + (current === l.id ? ' is-current' : '')} onClick={() => onEdit(l, i)}>
      <span className="q3-no">{String(i + 1).padStart(2, '0')}</span>
      <span className="q3-qty">{l.quantity} {l.uom}</span>
      <span className="q3-text"><b>{titleOf(l)}</b> — {l.description || 'No item description'}<StatusTags l={l} /></span>
      <span className="q3-dots" aria-hidden="true" />
      <span className="q3-amt">{money.fmt(m.totalPrice)}</span>
      <span className="q3-m"><MarginText margin={m.margin} /></span>
      <span className="q3-cat"><CatChip name={l.category} /></span>
      <RowActions l={l} label={'line ' + (i + 1)} onEdit={() => onEdit(l, i)} onRemove={() => onRemove(l.id)} />
    </div>
  );
}
function List({ g, flash, current, onEdit, onRemove }) {
  return <div className="q3">{g.lines.map((l, i) => <Line key={l.id} l={l} i={i} flash={flash} current={current} onEdit={onEdit} onRemove={onRemove} />)}</div>;
}

// Package header: a section heading of the quotation, with its figures written as a sentence.
function Head({ g, p, open, onToggle, onAdd }) {
  const money = useMoney();
  const { t, tone, pending } = usePackage(g.lines);
  const n = g.lines.length;
  return (
    <div className="h3">
      <div className="h3-title"><span className="h3-sec">Section {g.wp.code}</span><PackageName wp={g.wp} onRename={p.onRenamePackage} /><PackageTags g={g} p={p} pending={pending} /></div>
      <p className="h3-text">
        {n} cost line item{n === 1 ? '' : 's'} totalling <b>{money.code} {money.fmt(t.price)}</b>, against a cost of <b>{money.fmt(t.cost)}</b> —
        a profit of <b>{money.fmt(t.profit)}</b> at <b className={'band-text tone-' + tone}>{pct(t.margin)}</b>.
      </p>
      <div className="h3-links">
        <button type="button" onClick={onToggle} disabled={!n} aria-expanded={open}>{open ? 'Hide the lines' : 'Read the lines'}<span className={'ls-chev' + (open ? ' open' : '')}><Icon name="chevron" size={12} /></span></button>
        <button type="button" onClick={onAdd}><Icon name="plus" size={12} />Add Line Item</button>
      </div>
    </div>
  );
}

export default function S3Sentence(p) {
  return <SampleShell p={p} List={List} Popup={Popup} Head={Head} pkgClass="h3-box" />;
}
