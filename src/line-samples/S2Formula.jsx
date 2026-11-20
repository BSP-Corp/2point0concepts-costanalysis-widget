/* Sample 2 — Column sheet popup + formula list.
   Popup: labels as column headers with values beneath, in short bands. Header: the package as cost + profit = price.
   List: each line reads as its formula: qty × unit price = total price. */
import { lineMath } from '../lib/calc.js';
import { useMoney } from '../lib/money.js';
import { pct, yearsText } from '../lib/format.js';
import {
  Icon, SampleShell, Modal, PopupFoot, popupTitle, usePopupLine, useLineFields, CatChip, MarginText, StatusTags, RowActions, useFlashScroll, titleOf,
  PackageName, PackageTags, usePackage
} from './shared.jsx';

/* Popup — Column sheet: the property grid turned sideways. Each band has its labels as column headers and the values
   in the row beneath, with the section name running down the left edge; the whole line fits in a few short bands. */
function Band({ title, cols, tone }) {
  return (
    <div className={'cs-band' + (tone ? ' ' + tone : '')}>
      <div className="cs-side"><span>{title}</span></div>
      <div className="cs-cells" style={{ gridTemplateColumns: cols.map((c) => (c.span ? 'minmax(0,' + c.span + 'fr)' : 'minmax(0,1fr)')).join(' ') }}>
        {cols.map((c) => <div key={c.k} className={'cs-k' + (c.ro ? ' ro' : '')}>{c.k}{c.req && <i className="ls-req">*</i>}</div>)}
        {cols.map((c) => <div key={c.k} className={'cs-v' + (c.ro ? ' ro' : '')}>{c.v}{c.hint}</div>)}
      </div>
    </div>
  );
}

function Popup({ start, wp, index, onClose, onSave, onDelete, onRevert }) {
  const ctx = usePopupLine(start);
  const money = useMoney();
  const { C, m, noItem, noQty, skuHint, years } = useLineFields(ctx.l, ctx.onEdit, ctx.onPatch, ctx.tried);
  const out = (v, strong) => <span className={'cs-out' + (strong ? ' strong' : '')}>{v}</span>;
  return (
    <Modal variant="cs-modal" width={1100} onClose={onClose} label={wp.code + ' · ' + wp.name} title={popupTitle(ctx, index)}
      footer={<PopupFoot ctx={ctx} start={start} onClose={onClose} onSave={onSave} onDelete={onDelete} onRevert={onRevert} />}>
      <div className="cs">
        <Band title="Product" cols={[{ k: 'Vendor', v: C.vendor }, { k: 'Category', v: C.category }, { k: 'Type', v: C.type }, { k: 'Brand', v: C.brand }, { k: 'SKU', v: C.sku, hint: skuHint }]} />
        <Band title="Item" cols={[{ k: 'Model', v: C.model }, { k: 'UoM', v: C.uom }, { k: 'Item description', v: C.description, span: 3, hint: noItem && <div className="money-hint warn">Add a SKU or an item description.</div> }]} />
        <Band title="Pricing" tone="price" cols={[{ k: 'Qty', req: true, v: C.qty, hint: noQty && <div className="money-hint warn">Enter a quantity above 0.</div> }, { k: 'Unit cost', v: C.unitCost }, { k: 'Markup %', v: C.markup }, { k: 'Unit price', v: C.unitPrice }, { k: 'Total price', v: C.total }]} />
        <Band title="Results" tone="calc" cols={[{ k: 'Unit profit', ro: true, v: out(money.fmt(m.unitProfit)) }, { k: 'Total cost', ro: true, v: out(money.fmt(m.totalCost)) }, { k: 'Total profit', ro: true, v: out(money.fmt(m.totalProfit), true) }, { k: 'Margin', ro: true, v: out(<MarginText margin={m.margin} />) }, { k: 'Total price', ro: true, v: out(money.fmt(m.totalPrice), true) }]} />
        <Band title="Warranty" cols={[{ k: 'Warranty', ro: true, v: out(yearsText(ctx.l.warranty, '0 Years')) }, { k: 'Ext. warranty', v: C.ext }, { k: 'Total cover', ro: true, v: out(yearsText(years.total, '0 Years')) }, { k: '', v: null, span: 2 }]} />
      </div>
    </Modal>
  );
}

function Line({ l, i, flash, current, onEdit, onRemove }) {
  const money = useMoney();
  const m = lineMath(l);
  const ref = useFlashScroll(flash, l.id);
  return (
    <div ref={ref} className={'f2-row' + (l.isNew ? ' is-new' : l.isEditing ? ' is-edited' : '') + (flash === l.id ? ' ls-flash' : '') + (current === l.id ? ' is-current' : '')} onClick={() => onEdit(l, i)}>
      <span className="ls-no">{i + 1}</span>
      <div className="f2-item"><b className="mono">{titleOf(l)}</b><span className="muted">{l.description}</span></div>
      <span className="f2-cat"><CatChip name={l.category} /><StatusTags l={l} /></span>
      <div className="f2-eq">
        <span className="f2-q">{l.quantity} <small>{l.uom}</small></span><i>×</i><span>{money.fmt(l.unitPrice)}</span><i>=</i><b>{money.fmt(m.totalPrice)}</b>
      </div>
      <span className="f2-m"><MarginText margin={m.margin} /></span>
      <RowActions l={l} label={'line ' + (i + 1)} onEdit={() => onEdit(l, i)} onRemove={() => onRemove(l.id)} />
    </div>
  );
}
function List({ g, flash, current, onEdit, onRemove }) {
  return <div className="f2">{g.lines.map((l, i) => <Line key={l.id} l={l} i={i} flash={flash} current={current} onEdit={onEdit} onRemove={onRemove} />)}</div>;
}

// Package header: the package as one equation — cost + profit = price.
function Head({ g, p, open, onToggle, onAdd }) {
  const money = useMoney();
  const { t, tone, pending } = usePackage(g.lines);
  return (
    <div className="h2">
      <button type="button" className="h2-toggle" onClick={onToggle} aria-expanded={open} disabled={!g.lines.length} aria-label={open ? 'Hide lines' : 'Show lines'}>
        <span className={'ls-chev' + (open ? ' open' : '')}><Icon name="chevron" size={15} /></span>
      </button>
      <div className="h2-name"><span className="h2-code">{g.wp.code}</span><PackageName wp={g.wp} onRename={p.onRenamePackage} /><PackageTags g={g} p={p} pending={pending} /></div>
      <div className="h2-eq">
        <span className="h2-n">Σ {g.lines.length} line{g.lines.length === 1 ? '' : 's'}</span>
        <span><i>Cost</i><b>{money.fmt(t.cost)}</b></span><em>+</em>
        <span><i>Profit</i><b>{money.fmt(t.profit)}</b></span><em>=</em>
        <span className="h2-price"><i>Price</i><b>{money.fmt(t.price)}</b></span>
        <span className={'h2-m band-text tone-' + tone}>{pct(t.margin)}</span>
      </div>
      <button type="button" className="h2-add" onClick={onAdd}><span><Icon name="plus" size={13} /></span>Add Line Item</button>
    </div>
  );
}

export default function S2Formula(p) {
  return <SampleShell p={p} List={List} Popup={Popup} Head={Head} pkgClass="h2-box" />;
}
