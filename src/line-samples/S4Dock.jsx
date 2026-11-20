/* Sample 4 — Docked grid + table with category bars.
   Popup: rises from the bottom with three label | value grids side by side; the list stays visible above.
   Header: a compact toolbar with a switch for the lines. */
import { useEffect } from 'react';
import { lineMath } from '../lib/calc.js';
import { useMoney } from '../lib/money.js';
import { pct, yearsText } from '../lib/format.js';
import { categoryColor } from '../lib/categories.js';
import {
  Modal, PopupFoot, popupTitle, usePopupLine, useLineFields, SampleShell, MarginText, StatusTags, RowActions, useFlashScroll, titleOf,
  PackageName, PackageTags, usePackage, Icon
} from './shared.jsx';

/* Popup — Docked grid: rises from the bottom, full width, with three label | value grids side by side
   (Product · Pricing · Results & warranty); the list stays visible above with the line being edited highlighted. */
function Cell({ k, req, ro, children, hint }) {
  return (
    <div className={'dg-row' + (ro ? ' ro' : '')}>
      <span className="dg-k">{k}{req && <i className="ls-req">*</i>}</span>
      <div className="dg-v">{children}{hint}</div>
    </div>
  );
}

function Popup({ start, wp, index, onClose, onSave, onDelete, onRevert }) {
  const ctx = usePopupLine(start);
  const money = useMoney();
  const { C, m, noItem, noQty, skuHint, years } = useLineFields(ctx.l, ctx.onEdit, ctx.onPatch, ctx.tried);
  return (
    <Modal variant="dk-modal" lock={false} width={4000} onClose={onClose} label={wp.code + ' · ' + wp.name} title={popupTitle(ctx, index)}
      footer={<PopupFoot ctx={ctx} start={start} onClose={onClose} onSave={onSave} onDelete={onDelete} onRevert={onRevert} />}>
      <div className="dg">
        <div className="dg-col">
          <div className="dg-h">Product</div>
          <Cell k="Vendor">{C.vendor}</Cell><Cell k="Category">{C.category}</Cell><Cell k="Type">{C.type}</Cell><Cell k="Brand">{C.brand}</Cell>
          <Cell k="SKU" hint={skuHint}>{C.sku}</Cell><Cell k="Model">{C.model}</Cell><Cell k="UoM">{C.uom}</Cell>
          <Cell k="Description" hint={noItem && <div className="money-hint warn">Add a SKU or an item description.</div>}>{C.description}</Cell>
        </div>
        <div className="dg-col">
          <div className="dg-h">Pricing</div>
          <Cell k="Qty" req hint={noQty && <div className="money-hint warn">Enter a quantity above 0.</div>}>{C.qty}</Cell>
          <Cell k="Unit cost">{C.unitCost}</Cell><Cell k="Markup %">{C.markup}</Cell><Cell k="Unit price">{C.unitPrice}</Cell><Cell k="Total price">{C.total}</Cell>
          <Cell k="Ext. warranty">{C.ext}</Cell>
        </div>
        <div className="dg-col">
          <div className="dg-h">Results &amp; warranty</div>
          <Cell k="Unit profit" ro>{money.fmt(m.unitProfit)}</Cell><Cell k="Total cost" ro>{money.fmt(m.totalCost)}</Cell>
          <Cell k="Total profit" ro><b>{money.fmt(m.totalProfit)}</b></Cell><Cell k="Margin" ro><MarginText margin={m.margin} /></Cell>
          <Cell k="Warranty" ro>{yearsText(ctx.l.warranty, '0 Years')}</Cell><Cell k="Total cover" ro>{yearsText(years.total, '0 Years')}</Cell>
        </div>
      </div>
    </Modal>
  );
}

function Row({ l, i, flash, current, onEdit, onRemove }) {
  const money = useMoney();
  const m = lineMath(l);
  const ref = useFlashScroll(flash, l.id);
  useEffect(() => {   // keep the line being edited visible above the docked editor
    if (current !== l.id || !ref.current) return undefined;
    const raf = requestAnimationFrame(() => {   // after the page has made room below for the editor
      const r = ref.current.getBoundingClientRect();
      const target = window.innerHeight - Math.min(380, window.innerHeight * 0.72) - 120;
      if (r.top > target || r.top < 110) window.scrollBy({ top: r.top - Math.max(110, target - 60) });
    });
    return () => cancelAnimationFrame(raf);
  }, [current, l.id, ref]);
  return (
    <div ref={ref} style={{ '--cat': categoryColor(l.category) }}
      className={'d4-row' + (l.isNew ? ' is-new' : l.isEditing ? ' is-edited' : '') + (flash === l.id ? ' ls-flash' : '') + (current === l.id ? ' is-current' : '')} onClick={() => onEdit(l, i)}>
      <span className="muted">{i + 1}</span>
      <span className="d4-item"><b className="mono">{titleOf(l)}</b><span className="muted">{l.description}</span><StatusTags l={l} /></span>
      <span className="d4-cat">{l.category}</span>
      <span className="n mono">{l.quantity} <small className="muted">{l.uom}</small></span>
      <span className="n mono">{money.fmt(l.unitPrice)}</span>
      <span className="n mono strong">{money.fmt(m.totalPrice)}</span>
      <span className="n"><MarginText margin={m.margin} /></span>
      <RowActions l={l} label={'line ' + (i + 1)} onEdit={() => onEdit(l, i)} onRemove={() => onRemove(l.id)} />
    </div>
  );
}
function List({ g, flash, current, onEdit, onRemove }) {
  return (
    <div className="d4">
      <div className="d4-row d4-th"><span>#</span><span>Item</span><span>Category</span><span className="n">Qty</span><span className="n">Unit price</span><span className="n">Total price</span><span className="n">Margin</span><span /></div>
      <div className="d4-body">{g.lines.map((l, i) => <Row key={l.id} l={l} i={i} flash={flash} current={current} onEdit={onEdit} onRemove={onRemove} />)}</div>
    </div>
  );
}

// Package header: a compact toolbar — a switch shows the lines, figures as small stats.
function Head({ g, p, open, onToggle, onAdd }) {
  const money = useMoney();
  const { t, tone, pending } = usePackage(g.lines);
  return (
    <div className="h4">
      <div className="h4-name"><span className="h4-code">{g.wp.code}</span><PackageName wp={g.wp} onRename={p.onRenamePackage} /><PackageTags g={g} p={p} pending={pending} /></div>
      <label className={'h4-switch' + (!g.lines.length ? ' off' : '')}>
        <input type="checkbox" checked={open} onChange={onToggle} disabled={!g.lines.length} />
        <span className="h4-track" aria-hidden="true" />Lines <b>{g.lines.length}</b>
      </label>
      <div className="h4-stats">
        <span>Cost <b>{money.fmt(t.cost)}</b></span><span>Price <b>{money.fmt(t.price)}</b></span><span>Profit <b>{money.fmt(t.profit)}</b></span>
        <span className={'h4-m tone-' + tone}>{pct(t.margin)}</span>
      </div>
      <button type="button" className="btn primary sm h4-add" onClick={onAdd}><Icon name="plus" size={13} />Add Line Item</button>
    </div>
  );
}

export default function S4Dock(p) {
  return <SampleShell p={p} List={List} Popup={Popup} Head={Head} pkgClass="h4-box" />;
}
