/* Sample 1 — Property grid.
   Popup: a spreadsheet-style sheet of label | value rows in two columns (Product · Pricing, calculated, warranty);
   every value sits in its own cell, read-only values are tinted. List: a gridded sheet that scrolls inside its frame. */
import { lineMath } from '../lib/calc.js';
import { useMoney } from '../lib/money.js';
import { pct, yearsText } from '../lib/format.js';
import {
  SampleShell, Modal, PopupFoot, popupTitle, usePopupLine, useLineFields, CatChip, MarginText, StatusTags, RowActions, useFlashScroll, titleOf,
  PackageName, PackageTags, usePackage, Icon
} from './shared.jsx';

function Row({ k, req, ro, children, hint }) {
  return (
    <div className={'pg-row' + (ro ? ' ro' : '')}>
      <span className="pg-k">{k}{req && <i className="ls-req">*</i>}</span>
      <div className="pg-v">{children}{hint}</div>
    </div>
  );
}

function Popup({ start, wp, index, onClose, onSave, onDelete, onRevert }) {
  const ctx = usePopupLine(start);
  const money = useMoney();
  const { C, m, noItem, noQty, skuHint, years } = useLineFields(ctx.l, ctx.onEdit, ctx.onPatch, ctx.tried);
  return (
    <Modal variant="pg-modal" width={980} onClose={onClose} label={wp.code + ' · ' + wp.name} title={popupTitle(ctx, index)}
      footer={<PopupFoot ctx={ctx} start={start} onClose={onClose} onSave={onSave} onDelete={onDelete} onRevert={onRevert} />}>
      <div className="pg">
        <div className="pg-col">
          <div className="pg-h">Product</div>
          <Row k="Vendor">{C.vendor}</Row>
          <Row k="Category">{C.category}</Row>
          <Row k="Type">{C.type}</Row>
          <Row k="Brand">{C.brand}</Row>
          <Row k="SKU" hint={skuHint}>{C.sku}</Row>
          <Row k="Model">{C.model}</Row>
          <Row k="UoM">{C.uom}</Row>
          <Row k="Item description" hint={noItem && <div className="money-hint warn">Add a SKU or an item description.</div>}>{C.description}</Row>
          <div className="pg-h">Warranty</div>
          <Row k="Warranty" ro><span className="pg-out">{yearsText(ctx.l.warranty, '0 Years')}</span></Row>
          <Row k="Ext. warranty" hint={years.total > 0 && <span className="pg-note">Total {yearsText(years.total)}</span>}>{C.ext}</Row>
        </div>
        <div className="pg-col">
          <div className="pg-h">Pricing &amp; calculated values</div>
          <Row k="Qty" req hint={noQty && <div className="money-hint warn">Enter a quantity above 0.</div>}>{C.qty}</Row>
          <Row k="Unit cost">{C.unitCost}</Row>
          <Row k="Markup %">{C.markup}</Row>
          <Row k="Unit price">{C.unitPrice}</Row>
          <Row k="Total price">{C.total}</Row>
          <Row k="Unit profit" ro><span className="pg-out">{money.fmt(m.unitProfit)}</span></Row>
          <Row k="Total cost" ro><span className="pg-out">{money.fmt(m.totalCost)}</span></Row>
          <Row k="Total profit" ro><span className="pg-out strong">{money.fmt(m.totalProfit)}</span></Row>
          <Row k="Margin" ro><span className="pg-out"><MarginText margin={m.margin} /></span></Row>
        </div>
      </div>
    </Modal>
  );
}

function List({ g, flash, current, onEdit, onRemove }) {
  const money = useMoney();
  return (
    <div className="g1">
      <div className="g1-row g1-th"><span>#</span><span>SKU</span><span>Item description</span><span>Category</span><span className="n">Qty</span><span>UoM</span><span className="n">Unit price</span><span className="n">Total price</span><span className="n">Margin</span><span /></div>
      <div className="g1-body">
        {g.lines.map((l, i) => <GridRow key={l.id} l={l} i={i} money={money} flash={flash} current={current} onEdit={onEdit} onRemove={onRemove} />)}
      </div>
    </div>
  );
}
function GridRow({ l, i, money, flash, current, onEdit, onRemove }) {
  const m = lineMath(l);
  const ref = useFlashScroll(flash, l.id);
  return (
    <div ref={ref} className={'g1-row' + (l.isNew ? ' is-new' : l.isEditing ? ' is-edited' : '') + (flash === l.id ? ' ls-flash' : '') + (current === l.id ? ' is-current' : '')} onClick={() => onEdit(l, i)}>
      <span className="muted">{i + 1}</span>
      <span className="mono strong g1-ell">{titleOf(l)}</span>
      <span className="g1-ell">{l.description}<StatusTags l={l} /></span>
      <span className="g1-ell"><CatChip name={l.category} /></span>
      <span className="n mono">{l.quantity}</span>
      <span className="muted">{l.uom}</span>
      <span className="n mono">{money.fmt(l.unitPrice)}</span>
      <span className="n mono strong">{money.fmt(m.totalPrice)}</span>
      <span className="n"><MarginText margin={m.margin} /></span>
      <RowActions l={l} label={'line ' + (i + 1)} onEdit={() => onEdit(l, i)} onRemove={() => onRemove(l.id)} />
    </div>
  );
}

// Package header: a spreadsheet sheet-tab with the package figures in cells.
function Head({ g, p, open, onToggle, onAdd }) {
  const money = useMoney();
  const { t, tone, pending } = usePackage(g.lines);
  return (
    <div className="h1">
      <div className="h1-bar">
        <button type="button" className="h1-toggle" onClick={onToggle} aria-expanded={open} disabled={!g.lines.length} title={open ? 'Hide lines' : 'Show lines'}>
          <span className={'ls-chev' + (open ? ' open' : '')}><Icon name="chevron" size={13} /></span>{open ? 'Hide lines' : 'Show lines'}
        </button>
        <div className="h1-tab"><span className="h1-code">{g.wp.code}</span><PackageName wp={g.wp} onRename={p.onRenamePackage} /></div>
        <PackageTags g={g} p={p} pending={pending} />
        <span className="ls-foot-space" />
        <button type="button" className="h1-add" onClick={onAdd}><Icon name="plus" size={13} />Add Line Item</button>
      </div>
      <div className="h1-cells">
        <div><span>Lines</span><b>{g.lines.length}</b></div>
        <div><span>Cost</span><b>{money.fmt(t.cost)}</b></div>
        <div><span>Price</span><b>{money.fmt(t.price)}</b></div>
        <div><span>Profit</span><b>{money.fmt(t.profit)}</b></div>
        <div><span>Margin</span><b className={'band-text tone-' + tone}>{pct(t.margin)}</b></div>
      </div>
    </div>
  );
}

export default function S1Grid(p) {
  return <SampleShell p={p} List={List} Popup={Popup} Head={Head} pkgClass="h1-box" />;
}
