/* Shared pieces for the five Line Item samples (demo build only). They reuse the widget's own components (VendorPicker,
   PopSelect, SkuPicker, WpStats, Icon), calculations (lineMath, applyLineEdit, workPackageTotals, marginBand), validation
   (incompleteLines) and the state actions App passes to the Work Packages view. All Add / Edit happens in a popup. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/common/Icon.jsx';
import PopSelect from '../components/common/PopSelect.jsx';
import VendorPicker from '../components/workpackages/VendorPicker.jsx';
import SkuPicker from '../components/workpackages/SkuPicker.jsx';
import { getSkuOptions } from '../api/source.js';
import { applyLineEdit, lineMath, marginBand, workPackageTotals } from '../lib/calc.js';
import { pct, yearsText } from '../lib/format.js';
import { useMoney } from '../lib/money.js';
import { categoryColor } from '../lib/categories.js';
import { chipVars, packageVars } from '../lib/colors.js';
import { incompleteLines } from '../lib/versionPayload.js';

export { Icon, packageVars };
export const num = (v) => (v === '' || v == null ? 0 : Number(v));
const round = (v, d) => { const p = 10 ** d; return Math.round(((Number(v) || 0) + Number.EPSILON) * p) / p; };
export const isIncomplete = (l) => incompleteLines([l]).length > 0;
export const INCOMPLETE_MSG = 'Add a SKU or an item description, and a quantity above 0.';
export const titleOf = (l) => l.sku || l.model || l.description || 'New cost line item';

// ---------- small display pieces ----------
export function CatChip({ name }) {
  return <span className="cat-chip" style={chipVars(categoryColor(name))}>{name || '—'}</span>;
}
export function MarginText({ margin }) {
  const b = marginBand(margin);
  return <span className={'band-text tone-' + (b ? b.key : 'none')}>{pct(margin)}</span>;
}
export function StatusTags({ l }) {
  return (
    <>
      {l.isNew && <span className="new-tag">New</span>}
      {!l.isNew && l.isEditing && <span className="new-tag edit">Edited</span>}
      {(l.isNew || l.isEditing) && isIncomplete(l) && <span className="ls-warn-tag" title={INCOMPLETE_MSG}><Icon name="alert" size={11} />Incomplete</span>}
    </>
  );
}
export function Chevron({ open }) {
  return <span className={'ls-chev' + (open ? ' open' : '')} aria-hidden="true"><Icon name="chevron" size={14} /></span>;
}
export function warrantyText(l) {
  const base = Number(l.warranty) || 0;
  const ext = Number(l.extendedWarranty) || 0;
  if (!base && !ext) return '—';
  return yearsText(base, '0 Years') + (ext ? ' + ' + yearsText(ext) + ' ext.' : '');
}

// ---------- groups and page top (same as WorkPackagesView) ----------
export function useGroups(wps) {
  return useMemo(() => {
    if (!wps) return [];
    const by = new Map(wps.workPackages.map((w) => [w.id, []]));
    wps.lines.forEach((l) => { if (by.has(l.workPackageId)) by.get(l.workPackageId).push(l); });
    return wps.workPackages.map((w) => ({ wp: w, lines: by.get(w.id) }));
  }, [wps]);
}

function NewPackage({ onAdd }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const submit = (ev) => { ev.preventDefault(); const err = onAdd(name); if (err) { setMsg(err); return; } setName(''); setMsg(''); setOpen(false); };
  if (!open) return <button type="button" className="new-package" onClick={() => setOpen(true)}><Icon name="plus" size={14} />New AV Package</button>;
  return (
    <form className="new-package-form" onSubmit={submit}>
      <input className="cell-input" autoFocus value={name} placeholder="AV package name, e.g. Audio System" aria-label="AV package name"
        onChange={(ev) => { setName(ev.target.value); setMsg(''); }} onKeyDown={(ev) => { if (ev.key === 'Escape') { setOpen(false); setMsg(''); } }} />
      <button type="submit" className="btn primary sm">Create</button>
      <button type="button" className="btn outline sm" onClick={() => { setOpen(false); setMsg(''); setName(''); }}>Cancel</button>
      {msg && <span className="new-package-msg">{msg}</span>}
    </form>
  );
}

function ViewTop({ p, tools }) {
  const money = useMoney();
  const { wps, versionLabel, onAddPackage } = p;
  return (
    <>
      <p className={'fx-note' + (wps.fxMissing && wps.fxMissing.length ? ' warn' : '')}>
        {versionLabel && <><span className="version-tag">{versionLabel}</span> · </>}
        Amounts in <b>{money.code}</b>
        {wps.fxMissing && wps.fxMissing.length > 0 && <> · No rate for {wps.fxMissing.join(', ')}: those lines are shown unconverted.</>}
      </p>
      <div className="wps-toolbar">
        <div className="wps-toolbar-text"><b>AV packages</b><span className="muted small">Each AV package groups its Cost Line Items (Work Package).</span></div>
        <div className="ls-toolbar-tools">{tools}<NewPackage onAdd={onAddPackage} /></div>
      </div>
    </>
  );
}

// ---------- AV package header (same content as WpCard) with the list toggle ----------
export function PackageName({ wp, onRename }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(wp.name);
  const [msg, setMsg] = useState('');
  const close = () => { setEditing(false); setMsg(''); };
  const save = (ev) => { ev.preventDefault(); const err = onRename(wp.id, name); if (err) { setMsg(err); return; } close(); };
  if (!editing) {
    return (
      <>
        <h3>{wp.name}</h3>
        <button type="button" className="wp-rename" onClick={() => { setName(wp.name); setMsg(''); setEditing(true); }} title="Rename this AV package" aria-label={'Rename AV package ' + wp.name}><Icon name="edit" size={13} /></button>
        {wp.renamedFrom && <span className="new-tag renamed-tag" title={'Was: ' + wp.renamedFrom}>Renamed</span>}
      </>
    );
  }
  return (
    <form className="wp-name-form" onSubmit={save}>
      <div className="wp-name-row">
        <input className="cell-input wp-name-input" autoFocus value={name} aria-label="AV package name" maxLength={120}
          onChange={(ev) => { setName(ev.target.value); setMsg(''); }} onKeyDown={(ev) => { if (ev.key === 'Escape') close(); }} />
        <button type="submit" className="btn primary sm">Save</button>
        <button type="button" className="btn outline sm" onClick={close}>Cancel</button>
      </div>
      {msg && <span className="new-package-msg">{msg}</span>}
    </form>
  );
}

// Totals, margin band and pending count of one AV package (same calculations as WpCard).
export function usePackage(lines) {
  const t = useMemo(() => workPackageTotals(lines), [lines]);
  const band = marginBand(t.margin);
  return { t, band, tone: band ? band.key : 'none', pending: lines.filter((l) => l.isNew || l.isEditing).length };
}
// New / unsaved tags and the remove button of a new, empty AV package.
export function PackageTags({ g, p, pending }) {
  const { wp, lines } = g;
  return (
    <>
      {wp.isNew && <span className="new-tag">New</span>}
      {pending > 0 && <span className="ls-pending">{pending} unsaved</span>}
      {wp.isNew && !lines.some((l) => !l.isNew) && (
        <button type="button" className="row-tool" onClick={() => p.onRemovePackage(wp.id)} title="Remove this new AV package" aria-label={'Remove AV package ' + wp.name}><Icon name="x" size={13} /></button>
      )}
    </>
  );
}

function PackageHead({ g, p, open, onToggle, onAdd }) {
  const money = useMoney();
  const { wp, lines } = g;
  const t = useMemo(() => workPackageTotals(lines), [lines]);
  const band = marginBand(t.margin);
  const pending = lines.filter((l) => l.isNew || l.isEditing).length;
  return (
    <div className="wp-head ls-head">
      <div className="wp-id">
        <span className="wp-code">{wp.code}</span><PackageName wp={wp} onRename={p.onRenamePackage} />
        <button type="button" className={'ls-list-toggle' + (open ? ' open' : '')} onClick={onToggle} aria-expanded={open} disabled={!lines.length}>
          {lines.length} Cost Line Item{lines.length === 1 ? '' : 's'}<Chevron open={open} />
        </button>
        {wp.isNew && <span className="new-tag">New</span>}
        {pending > 0 && <span className="ls-pending">{pending} unsaved</span>}
        {wp.isNew && !lines.some((l) => !l.isNew) && (
          <button type="button" className="row-tool" onClick={() => p.onRemovePackage(wp.id)} title="Remove this new AV package" aria-label={'Remove AV package ' + wp.name}><Icon name="x" size={13} /></button>
        )}
      </div>
      <div className="wp-figs">
        <span>Cost <b>{money.fmt(t.cost)}</b></span>
        <span>Price <b>{money.fmt(t.price)}</b></span>
        <span>Profit <b>{money.fmt(t.profit)}</b></span>
        <span className={'band-text tone-' + (band ? band.key : 'none')}>{pct(t.margin)}</span>
        <button type="button" className="add-line" onClick={onAdd} title={'Add a cost line item to ' + wp.name}>
          <span className="add-line-ico"><Icon name="plus" size={13} /></span>Add Line Item
        </button>
      </div>
    </div>
  );
}

/* One sample = a compact List per package + a Popup for Add / Edit.
   Lists start collapsed; the popup edits a copy and only Save changes the quote. */
export function SampleShell({ p, List, Popup, Head = PackageHead, pkgClass = 'panel wp-card', listClass = '' }) {
  const groups = useGroups(p.wps);
  const commit = useCommit(p);
  const [open, setOpen] = useState({});            // package id → list expanded (collapsed by default)
  const [popup, setPopup] = useState(null);        // {line, wp, index}
  const [flash, setFlash] = useState('');          // last saved line, highlighted in the list
  useEffect(() => { if (!flash) return undefined; const t = setTimeout(() => setFlash(''), 2200); return () => clearTimeout(t); }, [flash]);
  if (p.error) return <p className="note info" role="status">{p.error}</p>;
  if (!p.wps) return <div className="skeleton" aria-busy="true" />;
  const anyOpen = groups.some((g) => open[g.wp.id]);
  const tools = groups.some((g) => g.lines.length)
    ? <button type="button" className="btn outline sm" onClick={() => setOpen(anyOpen ? {} : Object.fromEntries(groups.map((g) => [g.wp.id, true])))}>{anyOpen ? 'Collapse all lists' : 'Expand all lists'}</button>
    : null;
  const close = () => setPopup(null);
  const edit = (g) => (line, index) => setPopup({ line, wp: g.wp, index });
  return (
    <div className="wps-view ls-view">
      <ViewTop p={p} tools={tools} />
      {groups.length ? groups.map((g, i) => {
        const isOpen = !!open[g.wp.id] && g.lines.length > 0;
        return (
          <section key={g.wp.id} className={pkgClass + ' ls-pkg' + (isOpen ? ' is-open' : '')} style={packageVars(i)}>
            <Head g={g} p={p} open={isOpen} onToggle={() => setOpen((o) => ({ ...o, [g.wp.id]: !o[g.wp.id] }))}
              onAdd={() => edit(g)(blankLine(g.wp.id), g.lines.length)} />
            {!g.lines.length && (
              <div className="ls-empty-line">
                <span>{g.wp.isNew ? 'New AV package — add its first Cost Line Item.' : 'No costing line items added yet.'}</span>
                <button type="button" className="link-add" onClick={() => edit(g)(blankLine(g.wp.id), 0)}><Icon name="plus" size={13} />Add the first cost line item</button>
              </div>
            )}
            {isOpen && (
              <div className={'ls-list-wrap ' + listClass}>
                <List g={g} p={p} flash={flash} current={popup ? popup.line.id : ''} onEdit={edit(g)} onRemove={(id) => p.onRemoveLine(id)} />
              </div>
            )}
          </section>
        );
      }) : <p className="note">This version has no work packages yet.</p>}
      {popup && (
        <Popup key={popup.line.id + ':' + popup.index} start={popup.line} wp={popup.wp} index={popup.index} onClose={close}
          onSave={(line, original) => commit(line, original.id === 'draft' ? null : original, (id) => {
            setOpen((o) => ({ ...o, [popup.wp.id]: true })); setFlash(id); close();
          })}
          onDelete={(id) => { p.onRemoveLine(id); close(); }}
          onRevert={(id) => { p.onCancelEdit(id); setFlash(id); close(); }} />
      )}
    </div>
  );
}

// Row actions used by every list: Edit (popup) and Delete (two clicks).
export function RowActions({ l, label, onEdit, onRemove }) {
  return (
    <div className="row-tools">
      <button type="button" className="row-tool" onClick={(ev) => { ev.stopPropagation(); onEdit(); }} title="Edit this line item" aria-label={'Edit ' + label}><Icon name="edit" size={13} /></button>
      <DeleteButton label={label} onDelete={onRemove} />
    </div>
  );
}

// Keeps the highlighted (just saved) row in view inside its scrolling list.
export function useFlashScroll(flash, id) {
  const ref = useRef(null);
  useEffect(() => { if (flash && flash === id && ref.current) ref.current.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }, [flash, id]);
  return ref;
}

// ---------- inputs (same behaviour as WpCard) ----------
function Txt({ line, field, onEdit, placeholder, invalid }) {
  return <input className={'cell-input' + (invalid ? ' ls-invalid' : '')} value={line[field] || ''} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onEdit(line.id, field, e.target.value)} />;
}
function Num({ line, field, onEdit, label, money, step = 'any', value, invalid }) {
  const raw = value !== undefined ? value : line[field];
  const shown = money ? round(raw, money.baseDecimals) : raw;
  const input = (
    <input className={'cell-input n' + (invalid ? ' ls-invalid' : '')} type="number" min="0" step={step} value={shown}
      aria-label={money ? label + ' (' + money.base + ')' : label} title={money ? 'Entered in ' + money.base + ' (base currency)' : undefined}
      onChange={(e) => onEdit(line.id, field, num(e.target.value))} />
  );
  if (!money) return input;
  return (
    <div className="money-input">
      <div className="money-field">{input}<span className="money-code">{money.base}</span></div>
      {money.code !== money.base && <div className="money-hint">≈ {money.code} {money.fmt(raw)}</div>}
    </div>
  );
}
function Field({ label, wide, req, hint, children }) {
  return (
    <div className={'ls-field' + (wide ? ' wide' : '')}>
      <span className="ls-label">{label}{req && <i className="ls-req" aria-hidden="true">*</i>}</span>
      {children}
      {hint}
    </div>
  );
}

// ---------- Vendor → Category → Type → Brand → SKU cascade (same logic as WpCard) ----------
const ORDER = ['vendor', 'category', 'type', 'brand'];
const ID_KEY = { vendor: 'vendor_id', category: 'category_id', type: 'type_id', brand: 'brand_id' };
const nameIn = (list, id) => ((list || []).find((x) => String(x.ID) === String(id)) || {}).display_value || '';
const idIn = (list, idOrName) => {
  const hit = (list || []).find((x) => String(x.ID) === String(idOrName) || String(x.display_value).toLowerCase() === String(idOrName || '').toLowerCase());
  return hit ? String(hit.ID) : '';
};
const PRODUCT_FIELDS = { sku: '', productId: '', model: '', description: '', descFromProduct: false, uom: '', warranty: 0 };

function useCascade(l, onPatch) {
  const ids = l.ids || {};
  const sel = { vendor_id: ids.vendor || l.vendor || '', category_id: ids.category || l.category || '', type_id: ids.type || l.type || '', brand_id: ids.brand || l.brand || '' };
  const key = JSON.stringify(sel);
  const [state, setState] = useState({ status: 'loading', data: null });
  const req = useRef(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ status: 'loading', data: s.data }));
    getSkuOptions(sel)
      .then((r) => {
        if (!alive) return;
        setState({ status: 'ready', data: r });
        const s = r.selected || {};
        const want = { vendor: s.vendor_id || '', category: s.category_id || '', type: s.type_id || '', brand: s.brand_id || '' };
        if (ORDER.some((k) => want[k] && want[k] !== (ids[k] || ''))) onPatch(l.id, { ids: want });
      })
      .catch((e) => {
        console.error('[cost-analysis] SKU options unavailable', { selection: sel, code: e && e.code, error: e });
        if (alive) setState({ status: 'error', data: null });
      });
    return () => { alive = false; };
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps

  const change = (field, value, name) => {
    const data = state.data || {};
    const listOf = { category: data.categories, type: data.types, brand: data.brands };
    const after = ORDER.slice(ORDER.indexOf(field) + 1);
    const cleared = Object.fromEntries(after.map((k) => [k, '']));
    const immediate = { ...(l.productFill ? PRODUCT_FIELDS : { sku: '', productId: '' }), productFill: false, ...cleared, [field]: name != null ? name : nameIn(listOf[field], value) };
    onPatch(l.id, { ...immediate, ids: { ...ids, ...cleared, [field]: value, sku: '' } });
    const q = { ...sel, ...Object.fromEntries(after.map((k) => [ID_KEY[k], ''])), [ID_KEY[field]]: value };
    const mine = ++req.current;
    getSkuOptions(q).then((r) => {
      if (mine !== req.current) return;
      const s = r.selected || {};
      onPatch(l.id, {
        category: s.category_id ? nameIn(r.categories, s.category_id) : '', type: s.type_id ? nameIn(r.types, s.type_id) : '',
        brand: s.brand_id ? nameIn(r.brands, s.brand_id) : '',
        ids: { vendor: s.vendor_id || '', category: s.category_id || '', type: s.type_id || '', brand: s.brand_id || '', sku: '' }
      });
    }).catch((e) => console.error('[cost-analysis] SKU options unavailable', { selection: q, error: e }));
  };
  return { state, change };
}

/* Every field of a Cost Line Item as ready-made elements, so each popup can arrange them its own way.
   F.vendor … F.description (product), F.warranty / F.ext (warranty), F.qty … F.total (pricing). */
export function useLineFields(l, onEdit, onPatch, tried) {
  const money = useMoney();
  const m = lineMath(l);
  const { state, change } = useCascade(l, onPatch);
  const d = state.data || {};
  const loading = state.status === 'loading';
  const ids = l.ids || {};
  const vendorVal = ids.vendor || '';
  const catVal = idIn(d.categories, ids.category || l.category);
  const typeVal = idIn(d.types, ids.type || l.type);
  const brandVal = idIn(d.brands, ids.brand || l.brand);
  const asOpts = (list) => (list || []).map((x) => ({ value: String(x.ID), label: x.display_value }));
  const pickSku = (s) => onPatch(l.id, {
    productId: String(s.ID), sku: s.display_value || '', model: s.model || l.model || '',
    description: String(s.description || '').trim() || l.description || '', descFromProduct: !!String(s.description || '').trim(),
    vendor: (s.vendor && s.vendor.display_value) || l.vendor, uom: (s.unit && s.unit.display_value) || l.uom,
    warranty: Number(s.warranty_years) || 0,
    unitCost: money.base === 'SAR' ? Number(s.unit_cost_sar) || 0 : Number(s.unit_cost_aed) || 0, productFill: true, countryCleared: false,
    ids: { sku: String(s.ID), vendor: (s.vendor && s.vendor.ID) || ids.vendor || '', uom: (s.unit && s.unit.ID) || ids.uom || '' }
  });
  const clearSku = () => onPatch(l.id, { ...(l.productFill ? PRODUCT_FIELDS : { sku: '', productId: '' }), productFill: false, ids: { sku: '' } });
  const skuId = ids.sku || l.productId || '';
  const notListed = state.status === 'ready' && !!brandVal && !!skuId && !(d.skus || []).some((x) => String(x.ID) === String(skuId));
  useEffect(() => { if (notListed) onPatch(l.id, { ...(l.productFill ? PRODUCT_FIELDS : { sku: '', productId: '' }), productFill: false, countryCleared: true, ids: { sku: '' } }); }, [notListed]);   // eslint-disable-line react-hooks/exhaustive-deps
  const pickLookup = (field, list) => (value) => onPatch(l.id, { [field]: nameIn(list, value), ids: { [field]: value } });
  const failed = state.status === 'error';
  const noItem = tried && !(l.productId || String(l.sku || '').trim() || String(l.description || '').trim());
  const noQty = tried && !(Number(l.quantity) > 0);
  const ext = Math.max(0, Math.round(Number(l.extendedWarranty) || 0));
  const base = Number(l.warranty) || 0;
  const skuHint = failed ? <div className="money-hint">Product list unavailable</div> : (notListed || l.countryCleared) ? <div className="money-hint warn">Item not listed for this country, pick another SKU</div> : null;
  // Bare controls (C): each sample places them its own way. Labeled fields (F) wrap the same controls.
  const C = {
    vendor: <VendorPicker value={l.vendor} onPick={(v) => change('vendor', String(v.ID), v.display_value)} />,
    category: failed ? <Txt line={l} field="category" onEdit={onEdit} placeholder="Category" />
      : <PopSelect label="Category" value={catVal} options={asOpts(d.categories)} loading={loading} disabled={!vendorVal && !l.vendor} onChange={(v) => change('category', v)} placeholder="Category" />,
    type: failed ? <Txt line={l} field="type" onEdit={onEdit} placeholder="Type" />
      : <PopSelect label="Type" value={typeVal} options={asOpts(d.types)} loading={loading} disabled={!catVal} onChange={(v) => change('type', v)} placeholder="Type" />,
    brand: failed ? <Txt line={l} field="brand" onEdit={onEdit} placeholder="Brand" />
      : <PopSelect label="Brand" value={brandVal} options={asOpts(d.brands)} loading={loading} disabled={!typeVal} onChange={(v) => change('brand', v)} placeholder="Brand" />,
    sku: failed ? <Txt line={l} field="sku" onEdit={onEdit} placeholder="SKU" invalid={noItem} />
      : <div className={'ls-sku' + (noItem ? ' ls-invalid-wrap' : '')}><SkuPicker skus={brandVal ? d.skus : []} value={l.sku} loading={loading} disabled={!brandVal}
        placeholder={!vendorVal && !l.vendor ? 'Select vendor first' : !catVal ? 'Select category' : !typeVal ? 'Select type' : 'Select brand'}
        onPick={pickSku} onClear={clearSku} /></div>,
    model: <Txt line={l} field="model" onEdit={onEdit} placeholder="Model" />,
    uom: failed ? <Txt line={l} field="uom" onEdit={onEdit} placeholder="UoM" />
      : <PopSelect label="UoM" value={idIn(d.units, ids.uom || l.uom)} options={asOpts(d.units)} loading={loading} onChange={pickLookup('uom', d.units)} placeholder="UoM" minWidth={160} />,
    description: l.descFromProduct
      ? <div className="cell-readonly desc" title="From the Product master">{l.description}</div>
      : <Txt line={l} field="description" onEdit={onEdit} invalid={noItem} placeholder={l.productId ? 'No description on this product — add one' : 'Item description'} />,
    warranty: <span className="cell-readonly" title="From the Product master (read-only)">{yearsText(l.warranty, '0 Years')}</span>,
    ext: (
      <div className="years-input">
        <input className="cell-input n" type="number" min="0" step="1" value={ext} aria-label="Extended warranty (years)"
          onChange={(e) => onEdit(l.id, 'extendedWarranty', Math.max(0, Math.round(num(e.target.value))))} />
        <span className="years-unit">{ext === 1 ? 'Year' : 'Years'}</span>
      </div>
    ),
    qty: <Num line={l} field="quantity" onEdit={onEdit} label="Quantity" step="1" invalid={noQty} />,
    markup: <Num line={l} field="markup" onEdit={onEdit} label="Markup %" />,
    unitCost: <Num line={l} field="unitCost" onEdit={onEdit} label="Unit cost" money={money} />,
    unitPrice: <Num line={l} field="unitPrice" onEdit={onEdit} label="Unit price" money={money} />,
    total: <Num line={l} field="amount" value={m.totalPrice} onEdit={onEdit} label="Amount (total price)" money={money} />
  };
  const F = {
    vendor: <Field key="vendor" label="Vendor">{C.vendor}</Field>,
    category: <Field key="category" label="Category">{C.category}</Field>,
    type: <Field key="type" label="Type">{C.type}</Field>,
    brand: <Field key="brand" label="Brand">{C.brand}</Field>,
    sku: <Field key="sku" label="SKU" hint={skuHint}>{C.sku}</Field>,
    model: <Field key="model" label="Model">{C.model}</Field>,
    uom: <Field key="uom" label="UoM">{C.uom}</Field>,
    description: <Field key="description" label="Item description" wide hint={noItem && <div className="money-hint warn">Add a SKU or an item description.</div>}>{C.description}</Field>,
    warranty: <Field key="warranty" label="Warranty">{C.warranty}</Field>,
    ext: <Field key="ext" label="Ext. warranty" hint={(base + ext) > 0 && <div className="money-hint">Total {yearsText(base + ext)}</div>}>{C.ext}</Field>,
    qty: <Field key="qty" label="Qty" req hint={noQty && <div className="money-hint warn">Enter a quantity above 0.</div>}>{C.qty}</Field>,
    markup: <Field key="markup" label="Markup %">{C.markup}</Field>,
    unitCost: <Field key="unitCost" label="Unit cost">{C.unitCost}</Field>,
    unitPrice: <Field key="unitPrice" label="Unit price">{C.unitPrice}</Field>,
    total: <Field key="total" label="Total price">{C.total}</Field>
  };
  const missing = { product: !(l.productId || String(l.sku || '').trim() || String(l.description || '').trim()), pricing: !(Number(l.quantity) > 0) };
  return { F, C, m, missing, noItem, noQty, skuHint, years: { base, ext, total: base + ext } };
}

// Calculated values (never stored: derived by lineMath, like the widget).
export function computedOf(l, money) {
  const m = lineMath(l);
  return [
    { key: 'margin', label: 'Margin', value: <MarginText margin={m.margin} /> },
    { key: 'unitProfit', label: 'Unit profit', value: money.fmt(m.unitProfit) },
    { key: 'totalCost', label: 'Total cost', value: money.fmt(m.totalCost) },
    { key: 'totalPrice', label: 'Total price', value: money.fmt(m.totalPrice), strong: true },
    { key: 'totalProfit', label: 'Total profit', value: money.fmt(m.totalProfit), strong: true }
  ];
}
export function Computed({ l }) {
  const money = useMoney();
  return (
    <div className="ls-computed" aria-label="Calculated values">
      {computedOf(l, money).map((c) => <div key={c.key} className={'ls-ro' + (c.strong ? ' strong' : '')}><span>{c.label}</span><b>{c.value}</b></div>)}
    </div>
  );
}

// ---------- editing a copy in the popup: nothing changes in the quote until Save ----------
const META = ['id', 'isNew', 'isEditing', 'workPackageId'];
const strip = (l) => Object.fromEntries(Object.entries(l).filter(([k]) => !META.includes(k)));
export const blankLine = (workPackageId) => ({
  id: 'draft', isNew: true, workPackageId, ids: {},
  category: '', type: '', vendor: '', brand: '', model: '', sku: '', productId: '', description: '', uom: '', warranty: '', extendedWarranty: '',
  quantity: 1, unitCost: 0, markup: 20, unitPrice: 0
});
export function usePopupLine(start) {
  const [l, setL] = useState(start);
  const [tried, setTried] = useState(false);
  const onEdit = useCallback((id, field, value) => setL((c) => applyLineEdit(c, field, value)), []);
  const onPatch = useCallback((id, patch) => setL((c) => {
    const next = { ...c, ...patch, ids: { ...(c.ids || {}), ...(patch.ids || {}) } };
    return patch.unitCost !== undefined ? applyLineEdit(next, 'unitCost', patch.unitCost) : next;
  }), []);
  const bad = isIncomplete(l);
  return { l, onEdit, onPatch, tried, bad, isNew: start.id === 'draft', trySave: (onSave) => { setTried(true); if (!bad) onSave(l, start); } };
}
/* Save from a popup: a new line goes through the widget's onAddLine, then receives the entered values;
   an existing line gets the values only when something changed. done(id) runs after. */
export function useCommit(p) {
  const pending = useRef(null);
  const apply = useCallback((id, line) => {
    p.onPatchLine(id, strip(line));
    p.onEditLine(id, 'unitPrice', Number(line.unitPrice) || 0);   // keeps the entered unit price exactly
  }, [p]);
  useEffect(() => {
    const job = pending.current;
    if (!job || !p.wps) return;
    const hit = p.wps.lines.find((x) => x.isNew && x.workPackageId === job.line.workPackageId && !job.before.has(x.id));
    if (!hit) return;
    pending.current = null;
    apply(hit.id, job.line);
    if (job.done) job.done(hit.id);
  }, [p.wps, apply]);
  return useCallback((line, original, done) => {
    if (line.id === 'draft') {
      pending.current = { line, before: new Set(p.wps.lines.map((x) => x.id)), done };
      p.onAddLine(line.workPackageId);
      return;
    }
    if (!original || JSON.stringify(strip(original)) !== JSON.stringify(strip(line))) apply(line.id, line);
    if (done) done(line.id);
  }, [p, apply]);
}

// Popup frame with the widget's modal look (Esc / backdrop close). variant: '' | 'sheet' (slides in from the right).
export function Modal({ title, label, sub, onClose, footer, children, width = 980, variant = '', head, lock = true }) {
  const box = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {   // once per opening: focusing on every render would take the focus away from the field being typed in
    const onKey = (ev) => { if (ev.key === 'Escape' && !document.querySelector('.lookup-pop,.vendor-pop,.sku-pop')) closeRef.current(); };
    document.addEventListener('keydown', onKey);
    if (box.current) box.current.focus();
    const prev = document.body.style.overflow;
    if (lock) document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); if (lock) document.body.style.overflow = prev; };
  }, [lock]);
  return (
    <div className={'modal-backdrop ls-backdrop ' + variant} onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <div className={'modal ls-modal ' + variant} style={{ '--w': width + 'px' }} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <div className="modal-head">
          <div className="ls-modal-title">
            {label && <div className="label">{label}</div>}
            <h2>{title}</h2>
            {sub && <p className="muted small">{sub}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {head}
        <div className="modal-body">{children}</div>
        <div className="modal-foot">{footer}</div>
      </div>
    </div>
  );
}

// Standard popup footer: Delete / Revert (existing lines), validation note, Cancel, Save.
export function PopupFoot({ ctx, start, onClose, onSave, onDelete, onRevert, extra, saveText }) {
  return (
    <>
      {!ctx.isNew && <DeleteButton text="Delete" onDelete={() => onDelete(start.id)} />}
      {!ctx.isNew && start.isEditing && <button type="button" className="btn outline sm" onClick={() => onRevert(start.id)} title="Discard this line's unsaved changes"><Icon name="undo" size={13} />Revert</button>}
      <span className="ls-foot-space" />
      {ctx.tried && ctx.bad && <span className="ls-foot-warn"><Icon name="alert" size={13} />{INCOMPLETE_MSG}</span>}
      {extra}
      <button type="button" className="btn outline sm" onClick={onClose}>Cancel</button>
      {onSave && <button type="button" className="btn primary sm" onClick={() => ctx.trySave(onSave)}><Icon name="check" size={13} />{saveText || (ctx.isNew ? 'Add line item' : 'Save changes')}</button>}
    </>
  );
}
export const popupTitle = (ctx, index) => (ctx.isNew ? 'Add Cost Line Item' : 'Edit Cost Line Item ' + (index + 1));

// Two-click delete (first click asks, second deletes; resets after 3 s).
export function DeleteButton({ onDelete, label, text }) {
  const [ask, setAsk] = useState(false);
  useEffect(() => { if (!ask) return undefined; const t = setTimeout(() => setAsk(false), 3000); return () => clearTimeout(t); }, [ask]);
  if (text) {
    return (
      <button type="button" className={'btn sm ls-del-btn' + (ask ? ' ask' : '')} onClick={() => (ask ? onDelete() : setAsk(true))}>
        <Icon name="trash" size={13} />{ask ? 'Click again to delete' : text}
      </button>
    );
  }
  return (
    <button type="button" className={'row-x' + (ask ? ' ls-ask' : '')} onClick={(ev) => { ev.stopPropagation(); if (ask) onDelete(); else setAsk(true); }}
      aria-label={ask ? 'Confirm delete ' + label : 'Delete ' + label} title={ask ? 'Click again to delete' : 'Delete this line item'}>
      <Icon name={ask ? 'check' : 'x'} size={14} />
    </button>
  );
}
