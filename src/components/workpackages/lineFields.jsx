import { useCallback, useEffect, useRef, useState } from 'react';
import { useDivisions } from '../../lib/divisions.js';
import { applyLineEdit, lineMath } from '../../lib/calc.js';
import { yearsText } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import { getSkuOptions, checkVendorBooks, searchSkus } from '../../api/source.js';
import { incompleteLines } from '../../lib/versionPayload.js';
import SkuPicker from './SkuPicker.jsx';
import VendorPicker from './VendorPicker.jsx';
import VendorBooksConfirm from './VendorBooksConfirm.jsx';
import PopSelect from '../common/PopSelect.jsx';
import AutoText from '../common/AutoText.jsx';

export const num = (v) => (v === '' || v == null ? 0 : Number(v));
const round = (v, d) => { const p = 10 ** d; return Math.round(((Number(v) || 0) + Number.EPSILON) * p) / p; };
export const isIncomplete = (l) => incompleteLines([l]).length > 0;

// Editable cell. Money inputs are entered and stored in the BASE currency (never converted);
// the selected display currency only appears as a read-only "≈" hint under the input.
function Txt({ line, field, onEdit, placeholder, invalid, multiline }) {
  const props = { className: 'cell-input' + (multiline ? ' cell-text' : '') + (invalid ? ' is-invalid' : ''), value: line[field] || '', placeholder, 'aria-label': placeholder, onChange: (e) => onEdit(line.id, field, e.target.value) };
  return <AutoText multiline={multiline} {...props} />;
}
function Num({ line, field, onEdit, label, money, step = 'any', value, invalid, signed }) {
  const raw = value !== undefined ? value : line[field];
  const shown = money ? round(raw, money.baseDecimals) : raw;
  const input = (
    <input className={'cell-input n' + (invalid ? ' is-invalid' : '')} type="number" min="0" step={step} value={shown}
      aria-label={money ? label + ' (' + money.base + ')' : label} title={money ? 'Entered in ' + money.base + ' (base currency)' : undefined}
      onChange={(e) => { const v = num(e.target.value); onEdit(line.id, field, signed ? v : Math.max(0, v)); }} />
  );
  if (!money) return input;
  return (
    <div className="money-input">
      <div className="money-field">{input}<span className="money-code">{money.base}</span></div>
      {money.code !== money.base && <div className="money-hint">≈ {money.code} {money.fmt(raw)}</div>}
    </div>
  );
}

/* Category → Type → Brand → SKU, all from the Product master (Widget.get_sku_options) for the quote's country.
   A vendor picked before the SKU shows only its own Categories (and their items); a vendor without items lists every Category.
   Picking a SKU fills Model, Item Description, UoM, Quantity, unit cost and Warranty, and the Product's vendor for the
   country when no vendor is chosen yet; a chosen vendor is kept, and changing it later changes only the vendor.
   Vendor and UoM are lookups (Vendor / Units masters from the same call); every lookup keeps its record ID in l.ids. */
const ORDER = ['category', 'type', 'brand'];
const ID_KEY = { category: 'category_id', type: 'type_id', brand: 'brand_id' };
const nameIn = (list, id) => ((list || []).find((x) => String(x.ID) === String(id)) || {}).display_value || '';
const idIn = (list, idOrName) => {
  const hit = (list || []).find((x) => String(x.ID) === String(idOrName) || String(x.display_value).toLowerCase() === String(idOrName || '').toLowerCase());
  return hit ? String(hit.ID) : '';
};
// What a SKU fills (cleared again when the SKU is cleared or a filter changes).
const PRODUCT_FIELDS = { sku: '', skuName: '', productId: '', specSheet: '', certifications: '', model: '', description: '', descFromProduct: false, uom: '', warranty: 0, taxRate: null, taxName: '' };
// Removing the SKU (cleared, or no longer matching a changed filter) also clears what it filled: Model, UoM, Description,
// Warranty and the unit cost — whether it was picked now or saved earlier. A line without a SKU keeps its typed values.
const hasProduct = (l) => !!(l.productId || (l.ids && l.ids.sku) || String(l.sku || '').trim());
const clearedProduct = (l) => (hasProduct(l) ? { ...PRODUCT_FIELDS, unitCost: 0, productFill: false } : { sku: '', skuName: '', productId: '', specSheet: '', certifications: '', productFill: false });

function useCascade(l, onPatch) {
  const ids = l.ids || {};
  // The vendor narrows the lists to its items until a SKU is picked (Creator lists everything when the vendor has none);
  // once a SKU is picked the lists are the country's items, so changing the vendor never drops the item.
  const brandSel = ids.brand || l.brand || '';
  // Model (picked or filled by a SKU) narrows the SKU list to that Model's SKUs (get_sku_options "model").
  const sel = { vendor_id: hasProduct(l) ? '' : ids.vendor || '', category_id: ids.category || l.category || '', type_id: ids.type || l.type || '', brand_id: brandSel, model: brandSel ? String(l.model || '').trim() : '' };
  const key = JSON.stringify(sel);
  const [state, setState] = useState({ status: 'loading', data: null });
  const [attempt, setAttempt] = useState(0);   // Retry after a failed call (failed calls are not cached)
  const req = useRef(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ status: 'loading', data: s.data }));
    getSkuOptions(sel)
      .then((r) => {
        if (!alive) return;
        setState({ status: 'ready', data: r });
        // Keep the lookup IDs in step with the names (IDs are not compared as changes)
        const s = r.selected || {};
        const want = { category: s.category_id || '', type: s.type_id || '', brand: s.brand_id || '' };
        // A vendor change can leave a Category (Type, Brand) the new vendor does not have: clear it and what follows.
        const lost = sel.vendor_id ? ORDER.findIndex((k) => sel[ID_KEY[k]] && !want[k]) : -1;
        if (lost >= 0) {
          const cleared = Object.fromEntries(ORDER.slice(lost).map((k) => [k, '']));
          onPatch(l.id, { ...cleared, ids: { ...want, ...cleared } });
        } else if (ORDER.some((k) => want[k] && want[k] !== (ids[k] || ''))) onPatch(l.id, { ids: want });
      })
      .catch((e) => {
        console.error('[cost-analysis] SKU options unavailable', { selection: sel, code: e && e.code, error: e });
        if (alive) setState({ status: 'error', data: null });
      });
    return () => { alive = false; };
  }, [key, attempt]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Changing one filter: clear the SKU (and what the SKU filled) and the filters after it, then apply the server-validated selection.
  const change = (field, value) => {
    const data = state.data || {};
    const listOf = { category: data.categories, type: data.types, brand: data.brands };
    const after = ORDER.slice(ORDER.indexOf(field) + 1);
    const cleared = Object.fromEntries(after.map((k) => [k, '']));
    const immediate = { ...clearedProduct(l), ...cleared, model: '', [field]: nameIn(listOf[field], value) };
    onPatch(l.id, { ...immediate, ids: { ...ids, ...cleared, [field]: value, sku: '', ...(hasProduct(l) ? { uom: '' } : {}) } });
    const q = { ...sel, ...Object.fromEntries(after.map((k) => [ID_KEY[k], ''])), [ID_KEY[field]]: value, model: '' };
    const mine = ++req.current;
    getSkuOptions(q).then((r) => {
      if (mine !== req.current) return;                       // a newer change already won
      const s = r.selected || {};
      onPatch(l.id, {
        category: s.category_id ? nameIn(r.categories, s.category_id) : '', type: s.type_id ? nameIn(r.types, s.type_id) : '',
        brand: s.brand_id ? nameIn(r.brands, s.brand_id) : '',
        ids: { category: s.category_id || '', type: s.type_id || '', brand: s.brand_id || '', sku: '' }
      });
    }).catch((e) => console.error('[cost-analysis] SKU options unavailable', { selection: q, error: e }));
  };
  return { state, change, sel, retry: () => setAttempt((n) => n + 1) };
}

/* Every field of a Cost Line Item as a ready control (C), with the calculated values (m) and the validation flags.
   tried: show the missing-value hints (after a first Save). */
export function useLineFields(l, onEdit, onPatch, tried) {
  const money = useMoney();
  const m = lineMath(l);
  const { state, change, sel, retry } = useCascade(l, onPatch);
  const d = state.data || {};
  const loading = state.status === 'loading';
  const ids = l.ids || {};
  const catVal = idIn(d.categories, ids.category || l.category);
  const typeVal = idIn(d.types, ids.type || l.type);
  const brandVal = idIn(d.brands, ids.brand || l.brand);
  const asOpts = (list) => (list || []).map((x) => ({ value: String(x.ID), label: x.display_value }));
  // After a vendor is set (picked, or filled by a SKU) Creator checks its Zoho Books ID for the quote's organization;
  // without one, ask to keep it (created in Books with its PO) or clear it. Only the latest vendor's answer counts.
  const [askVendor, setAskVendor] = useState('');
  const lastVendor = useRef('');
  const checkBooks = (v) => {
    if (!v || !v.ID) return;
    const vid = String(v.ID);
    lastVendor.current = vid;
    const ask = () => setAskVendor(v.display_value || 'This vendor');
    if (String(v.books_ok) === 'false') { ask(); return; }   // the vendor list already says so: no wait
    checkVendorBooks(vid)
      .then((r) => {
        console.info('[cost-analysis] vendor Books check', { vendor: vid, books_ok: r && r.books_ok, response: r });
        if (r && r.books_ok === undefined) console.warn('[cost-analysis] vendor Books check: no books_ok in the response, replace Widget.get_sku_options');
        if (lastVendor.current === vid && String(r && r.books_ok) === 'false') ask();
      })
      .catch((e) => console.error('[cost-analysis] vendor Books check unavailable', { vendor: vid, error: e }));
  };
  // Picking a vendor sets only the vendor: Category, the item and every other value stay.
  const pickVendor = (v) => {
    onPatch(l.id, { vendor: v.display_value, ids: { vendor: String(v.ID) } });
    checkBooks(v);
  };
  // Red ×: only the vendor is removed (the lists keep their filter once a SKU is picked).
  const clearVendor = () => { lastVendor.current = ''; setAskVendor(''); onPatch(l.id, { vendor: '', ids: { vendor: '' } }); };
  const pickSku = (s) => { onPatch(l.id, {
    productId: String(s.ID), sku: s.display_value || '', skuName: s.item_name || '', model: s.model || l.model || '',
    specSheet: s.spec_sheet || '', certifications: s.certifications || '',
    description: String(s.description || '').trim() || l.description || '', descFromProduct: !!String(s.description || '').trim(),
    vendor: (ids.vendor && l.vendor) || (s.vendor && s.vendor.display_value) || l.vendor, uom: (s.unit && s.unit.display_value) || l.uom,
    warranty: Number(s.warranty_years) || 0, quantity: Number(l.quantity) > 0 ? l.quantity : 1,
    // the Product's tax (tax_rate -1 = none for this country → the country rate applies); a tax set on the line itself stays
    ...(l.taxSource === 'line' ? {} : Number(s.tax_rate) >= 0 && s.tax_rate !== '' && s.tax_rate != null
      ? { taxRate: Number(s.tax_rate), taxName: s.tax_name || '', taxSource: 'product' } : { taxRate: null, taxName: '', taxSource: 'country' }),
    unitCost: money.base === 'SAR' ? Number(s.unit_cost_sar) || 0 : Number(s.unit_cost_aed) || 0, productFill: true, countryCleared: false,
    ids: { sku: String(s.ID), vendor: (ids.vendor && l.vendor ? ids.vendor : (s.vendor && s.vendor.ID) || ids.vendor || ''), uom: (s.unit && s.unit.ID) || ids.uom || '' }
  }); if (!(ids.vendor && l.vendor) && s.vendor) checkBooks(s.vendor); };
  const clearSku = () => onPatch(l.id, { ...clearedProduct(l), ids: { sku: '', uom: '' } });
  // 2PO-I110: an item found by search (no Category picked): Category, Type and Brand come from the item, then it fills like a SKU pick.
  const pickFound = (s) => {
    const c = s.category || {}; const t = s.type || {}; const b = s.brand || {};
    onPatch(l.id, { category: c.display_value || '', type: t.display_value || '', brand: b.display_value || '', ids: { category: String(c.ID || ''), type: String(t.ID || ''), brand: String(b.ID || '') } });
    pickSku(s);
  };
  // Model pick: get_sku_options with "model" returns only that Model's SKUs. Exactly one → fill it like a SKU pick
  // (SKU, Item Description, UoM …); several → the SKU list shows only those and nothing else is filled. All fields stay editable.
  const pickModel = (name) => {
    const curSku = String(ids.sku || l.productId || '');
    const keep = !!curSku && (d.skus || []).some((x) => String(x.ID) === curSku && String(x.model || '').trim() === name);
    onPatch(l.id, keep ? { model: name } : { ...clearedProduct(l), model: name, ids: { sku: '', ...(hasProduct(l) ? { uom: '' } : {}) } });
    if (keep || !name) return;
    getSkuOptions({ ...sel, model: name })
      .then((r) => { const list = (r.skus || []).filter((x) => String(x.model || '').trim() === name); if (list.length === 1) pickSku(list[0]); })
      .catch((e) => console.error('[cost-analysis] SKU options for model unavailable', { model: name, error: e }));
  };
  const modelOpts = [...new Set([...(d.models || []), ...(String(l.model || '').trim() ? [String(l.model).trim()] : [])])].map((x) => ({ value: x, label: x }));
  // A selected item must be listed for the quote's country: once the item list for the brand is known, drop an item that is not in it.
  const skuId = ids.sku || l.productId || '';
  // Only the country check may drop an item: while a Model filter is applied (d.selected.model) the list holds only that Model's
  // SKUs, so an item missing from it is NOT removed (that cleared SKU, Model, description, UoM and cost of saved lines).
  const modelFiltered = !!(d.selected && d.selected.model);
  const notListed = state.status === 'ready' && !modelFiltered && !!brandVal && !!skuId && !(d.skus || []).some((x) => String(x.ID) === String(skuId));
  useEffect(() => { if (notListed) onPatch(l.id, { ...clearedProduct(l), countryCleared: true, ids: { sku: '', uom: '' } }); }, [notListed]);   // eslint-disable-line react-hooks/exhaustive-deps
  const pickLookup = (field, list) => (value) => onPatch(l.id, { [field]: nameIn(list, value), ids: { [field]: value } });
  const divisions = useDivisions();
  const divisionOpts = divisions.options.map((x) => ({ value: String(x.id), label: x.name || x.code }));
  const pickDivision = (value) => { const hit = divisions.options.find((x) => String(x.id) === String(value)); onPatch(l.id, { division: hit ? (hit.name || hit.code || '') : '', ids: { division: String(value) } }); };
  const failed = state.status === 'error';
  const noItem = !!tried && !(l.productId || String(l.sku || '').trim() || String(l.description || '').trim());
  const noQty = !!tried && !(Number(l.quantity) > 0);
  const ext = Math.max(0, Math.round(Number(l.extendedWarranty) || 0));
  const base = Number(l.warranty) || 0;
  const skuHint = (notListed || l.countryCleared) ? <div className="money-hint warn">Item not listed for this country, pick another SKU</div> : null;
  // The lists come from Creator; if the call fails the fields stay lookups and offer a retry (never a free-text box).
  // Creator has no usable items: say why instead of showing an empty list.
  const EMPTY = {
    NO_PRODUCTS: 'There are no items with a category in the Product master.',
    OTHER_COUNTRY: "No items are listed for this quote's country (Product → Country).",
    INACTIVE: 'All items for this country are inactive.'
  };
  const emptyHint = !failed && state.status === 'ready' && !(d.categories || []).length
    ? <div className="money-hint warn lookup-error">{EMPTY[d.empty_reason] || 'No items found for this vendor.'}</div> : null;
  const listError = failed ? (
    <div className="money-hint warn lookup-error">Something went wrong. Please contact the administrator. <button type="button" className="link-retry" onClick={retry}>Retry</button></div>
  ) : emptyHint;
  const C = {
    vendor: <>
      <VendorPicker value={l.vendor} onPick={pickVendor} onClear={clearVendor} />
      {askVendor && <VendorBooksConfirm vendor={askVendor} onYes={() => setAskVendor('')} onNo={() => { onPatch(l.id, { vendor: '', ids: { vendor: '' } }); setAskVendor(''); }} />}
    </>,
    category: <PopSelect label="Category" value={catVal} valueLabel={l.category} options={asOpts(d.categories)} loading={loading} disabled={failed} onChange={(v) => change('category', v)} placeholder="Select category" />,
    type: <PopSelect label="Type" value={typeVal} valueLabel={l.type} options={asOpts(d.types)} loading={loading} disabled={failed || !catVal} onChange={(v) => change('type', v)} placeholder="Select type" />,
    brand: <PopSelect label="Brand" value={brandVal} valueLabel={l.brand} options={asOpts(d.brands)} loading={loading} disabled={failed || !typeVal} onChange={(v) => change('brand', v)} placeholder="Select brand" />,
    // One SKU per model: once an item is picked the SKU is shown read-only (change the item from Model).
    sku: (ids.sku || l.productId) && l.sku
      ? <div className="cell-readonly sku-fixed" title="SKU of the selected model. To change it, pick another Model.">{l.sku}</div>
      : <div className={'sku-cell' + (noItem ? ' is-invalid' : '')}><SkuPicker skus={brandVal ? d.skus : []} value={l.sku} valueLabel={l.skuName} selectedId={ids.sku || l.productId} loading={loading} disabled={failed}
      placeholder={failed ? 'Product list unavailable' : 'Select brand'} search={searchSkus}
      onPick={brandVal ? pickSku : pickFound} onFound={pickFound} onClear={clearSku} /></div>,
    // 2PO-I110: no Brand yet → the Model is searched directly (model number, SKU or description) and the pick fills every column.
    // With a Brand: the brand's items by model; typing also searches every other item (2PO-I110, both ways).
    model: brandVal
      ? <SkuPicker skus={d.skus} label="Model" primary={(s) => s.model || s.display_value} value={String(l.model || '').trim()} selectedId={ids.sku || l.productId} loading={loading} disabled={failed}
        placeholder="Select model" search={searchSkus} onPick={pickSku} onFound={pickFound} onClear={clearSku} />
      : <SkuPicker skus={[]} label="Model" primary={(s) => s.model} value={String(l.model || '').trim()} selectedId={ids.sku || l.productId} disabled={failed}
        placeholder="Product list unavailable" search={searchSkus} onPick={pickFound} onClear={clearSku} />,
    uom: <PopSelect label="UoM" value={idIn(d.units, ids.uom || l.uom)} valueLabel={l.uom} options={asOpts(d.units)} loading={loading} disabled={failed} onChange={pickLookup('uom', d.units)} placeholder="Select uom" minWidth={160} />,
    // Division per line (Costing_Lineitem.Division); a new line starts with the header Division
    division: <PopSelect label="Division" value={String(ids.division || (divisionOpts.find((o) => o.label === l.division) || {}).value || '')} valueLabel={l.division} options={divisionOpts} onChange={pickDivision} placeholder="Select division" minWidth={180} />,
    description: l.descFromProduct
      ? <div className="cell-readonly desc" title="From the Product master">{l.description}</div>
      : <Txt line={l} field="description" onEdit={onEdit} invalid={noItem} multiline placeholder={l.productId ? 'No description on this product — add one' : 'Item description'} />,
    ext: (
      <div className="years-input">
        <input className="cell-input n" type="number" min="0" step="1" value={ext} aria-label="Extended warranty (years)"
          onChange={(e) => onEdit(l.id, 'extendedWarranty', Math.max(0, Math.round(num(e.target.value))))} />
        <span className="years-unit">{ext === 1 ? 'Year' : 'Years'}</span>
      </div>
    ),
    qty: <Num line={l} field="quantity" onEdit={onEdit} label="Quantity" step="1" invalid={noQty} />,
    markup: <Num line={l} field="markup" onEdit={onEdit} label="Markup %" signed />,
    unitCost: <Num line={l} field="unitCost" onEdit={onEdit} label="Unit cost" money={money} />,
    unitPrice: <Num line={l} field="unitPrice" onEdit={onEdit} label="Unit price" money={money} />,
    total: <Num line={l} field="amount" value={m.totalPrice} onEdit={onEdit} label="Amount (total price)" money={money} />
  };
  return { C, m, noItem, noQty, skuHint, listError, years: { base, ext, total: base + ext }, yearsText };
}

// A working copy of a line for the popup: the quote changes only when the copy is saved.
export function useDraftLine(start) {
  const [l, setL] = useState(start);
  const onEdit = useCallback((id, field, value) => setL((c) => applyLineEdit(c, field, value)), []);
  const onPatch = useCallback((id, patch) => setL((c) => {
    const next = { ...c, ...patch, ids: { ...(c.ids || {}), ...(patch.ids || {}) } };
    return patch.unitCost !== undefined ? applyLineEdit(next, 'unitCost', patch.unitCost) : next;
  }), []);
  return [l, onEdit, onPatch];
}
