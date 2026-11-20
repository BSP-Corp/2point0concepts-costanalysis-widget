/* Sample 5 — Dark grid popup + list grouped by category.
   Popup: the property grid on a dark panel with coloured section strips. Header: a dark strip. */
import { lineMath } from '../lib/calc.js';
import { useMoney } from '../lib/money.js';
import { pct, yearsText } from '../lib/format.js';
import { categoryColor } from '../lib/categories.js';
import {
  Icon, SampleShell, Modal, PopupFoot, popupTitle, usePopupLine, useLineFields, MarginText, StatusTags, RowActions, useFlashScroll, titleOf,
  PackageName, PackageTags, usePackage
} from './shared.jsx';

/* Popup — Dark grid: the property grid on a dark panel. Each section has its own coloured header strip and icon;
   labels sit in a narrow dark column, values in a lighter one, calculated values glow green. */
function Row({ k, req, ro, children, hint }) {
  return (
    <div className={'dz-row' + (ro ? ' ro' : '')}>
      <span className="dz-k">{k}{req && <i className="ls-req">*</i>}</span>
      <div className="dz-v">{children}{hint}</div>
    </div>
  );
}
function Sec({ icon, title, tone, children }) {
  return <section className={'dz-sec ' + tone}><div className="dz-h"><Icon name={icon} size={13} />{title}</div>{children}</section>;
}

function Popup({ start, wp, index, onClose, onSave, onDelete, onRevert }) {
  const ctx = usePopupLine(start);
  const money = useMoney();
  const { C, m, noItem, noQty, skuHint, years } = useLineFields(ctx.l, ctx.onEdit, ctx.onPatch, ctx.tried);
  return (
    <Modal variant="di-modal dz-modal" width={1000} onClose={onClose} label={wp.code + ' · ' + wp.name} title={popupTitle(ctx, index)}
      footer={<PopupFoot ctx={ctx} start={start} onClose={onClose} onSave={onSave} onDelete={onDelete} onRevert={onRevert} />}>
      <div className="dz">
        <Sec icon="layers" title="Product" tone="blue">
          <Row k="Vendor">{C.vendor}</Row><Row k="Category">{C.category}</Row><Row k="Type">{C.type}</Row><Row k="Brand">{C.brand}</Row>
          <Row k="SKU" hint={skuHint}>{C.sku}</Row><Row k="Model">{C.model}</Row><Row k="UoM">{C.uom}</Row>
          <Row k="Description" hint={noItem && <div className="money-hint warn">Add a SKU or an item description.</div>}>{C.description}</Row>
        </Sec>
        <div className="dz-stack">
          <Sec icon="wallet" title="Pricing" tone="violet">
            <Row k="Qty" req hint={noQty && <div className="money-hint warn">Enter a quantity above 0.</div>}>{C.qty}</Row>
            <Row k="Unit cost">{C.unitCost}</Row><Row k="Markup %">{C.markup}</Row><Row k="Unit price">{C.unitPrice}</Row><Row k="Total price">{C.total}</Row>
          </Sec>
          <Sec icon="trend" title="Calculated" tone="green">
            <Row k="Unit profit" ro>{money.fmt(m.unitProfit)}</Row><Row k="Total cost" ro>{money.fmt(m.totalCost)}</Row>
            <Row k="Total profit" ro>{money.fmt(m.totalProfit)}</Row><Row k="Margin" ro><MarginText margin={m.margin} /></Row>
          </Sec>
          <Sec icon="check" title="Warranty" tone="amber">
            <Row k="Warranty" ro>{yearsText(ctx.l.warranty, '0 Years')}</Row>
            <Row k="Ext. warranty" hint={years.total > 0 && <span className="dz-note">Total {yearsText(years.total)}</span>}>{C.ext}</Row>
          </Sec>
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
    <div ref={ref} className={'c5-row' + (l.isNew ? ' is-new' : l.isEditing ? ' is-edited' : '') + (flash === l.id ? ' ls-flash' : '') + (current === l.id ? ' is-current' : '')} onClick={() => onEdit(l, i)}>
      <span className="muted">{i + 1}</span>
      <span className="c5-item"><b className="mono">{titleOf(l)}</b><span className="muted">{[l.brand, l.model].filter(Boolean).join(' ')} · {l.description}</span><StatusTags l={l} /></span>
      <span className="n mono">{l.quantity} <small className="muted">{l.uom}</small></span>
      <span className="n mono strong">{money.fmt(m.totalPrice)}</span>
      <span className="n"><MarginText margin={m.margin} /></span>
      <RowActions l={l} label={'line ' + (i + 1)} onEdit={() => onEdit(l, i)} onRemove={() => onRemove(l.id)} />
    </div>
  );
}
function List({ g, flash, current, onEdit, onRemove }) {
  const byCat = [];
  g.lines.forEach((l, i) => {
    const name = l.category || 'Uncategorised';
    let grp = byCat.find((x) => x.name === name);
    if (!grp) { grp = { name, rows: [] }; byCat.push(grp); }
    grp.rows.push({ l, i });
  });
  return (
    <div className="c5">
      {byCat.map((grp) => {
        return (
          <div key={grp.name} className="c5-grp" style={{ '--cat': categoryColor(grp.name) }}>
            <div className="c5-gh"><i />{grp.name}<span className="muted">{grp.rows.length} line{grp.rows.length === 1 ? '' : 's'}</span></div>
            {grp.rows.map(({ l, i }) => <Line key={l.id} l={l} i={i} flash={flash} current={current} onEdit={onEdit} onRemove={onRemove} />)}
          </div>
        );
      })}
    </div>
  );
}

// Package header: a dark strip matching the inspector popup.
function Head({ g, p, open, onToggle, onAdd }) {
  const money = useMoney();
  const { t, tone, pending } = usePackage(g.lines);
  return (
    <div className="h5">
      <div className="h5-name"><span className="h5-code">{g.wp.code}</span><PackageName wp={g.wp} onRename={p.onRenamePackage} /><span className="h5-count">{g.lines.length} lines</span><PackageTags g={g} p={p} pending={pending} /></div>
      <div className="h5-figs">
        <span><i>Cost</i>{money.fmt(t.cost)}</span><span><i>Price</i>{money.fmt(t.price)}</span><span><i>Profit</i>{money.fmt(t.profit)}</span>
        <span className={'h5-m tone-' + tone}>{pct(t.margin)}</span>
      </div>
      <button type="button" className="h5-toggle" onClick={onToggle} aria-expanded={open} disabled={!g.lines.length} aria-label={open ? 'Hide lines' : 'Show lines'}>
        <span className={'ls-chev' + (open ? ' open' : '')}><Icon name="chevron" size={15} /></span>
      </button>
      <button type="button" className="h5-add" onClick={onAdd}><Icon name="plus" size={13} />Add Line Item</button>
    </div>
  );
}

export default function S5Inspector(p) {
  return <SampleShell p={p} List={List} Popup={Popup} Head={Head} pkgClass="h5-box" />;
}
