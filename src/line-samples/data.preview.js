/* Line Item samples only (never packed): a larger sample Product master and sample Cost Line Items, in the same shapes as
   Widget.get_sku_options and Widget.get_work_packages, so the samples can be tested with realistic data.
   Replaces src/data/mockSku.js in the samples build (same exports). */
const ref = (id, name) => ({ ID: id, display_value: name });
const CATS = [ref('C0', '2point0 Services'), ref('C1', 'Hardware'), ref('C2', 'Software'), ref('C3', 'Outsourced Services'), ref('C4', 'Logistics'), ref('C5', 'Internal Services')];
const TYPES = { T1: 'Acoustic Pod', T2: 'Meeting Pod', T3: 'Microphone', T4: 'Licence', T5: 'Display', T6: 'Processor', T7: 'Control', T8: 'Camera',
  T9: 'Media Player', T10: 'Installation', T11: 'Programming', T12: 'Freight', T13: 'Project Management', T14: 'Cabling' };
const BRANDS = { B1: 'Framery', B2: 'Shure', B3: 'Samsung', B4: 'Crestron', B5: 'Logitech', B6: 'BrightSign', B7: '2point0', B8: 'Gulf Freight', B9: 'Kramer' };
const VENDORS = [ref('V1', 'Framery Middle East'), ref('V2', 'Framery'), ref('V3', 'AV Distribution'), ref('V4', 'Samsung Gulf'), ref('V5', 'Crestron ME'),
  ref('V6', 'Logitech ME'), ref('V7', 'BrightSign ME'), ref('V8', '2point0 Concepts'), ref('V9', 'Gulf Freight LLC'), ref('V10', 'Riyadh Cabling Co.')];
const UNITS = [ref('U2', 'licence'), ref('U4', 'lot'), ref('U3', 'set'), ref('U1', 'unit')];
const ALL_VENDORS = [...VENDORS, ...Array.from({ length: 250 }, (_, i) => ref('VX' + (i + 1), 'Vendor ' + String(i + 1).padStart(3, '0') + ' Trading LLC'))]
  .sort((a, b) => a.display_value.localeCompare(b.display_value));

// [id, vendor, category, type, brand, model, sku, item name, description, unit cost (SAR), unit, warranty years]
const ROWS = [
  ['P1', 'V1', 'C1', 'T1', 'B1', 'One Compact', 'FR-ONE-C', 'Framery One Compact', 'Smart soundproof office pod, single person', 8400, 'U1', 2],
  ['P2', 'V1', 'C1', 'T1', 'B1', 'One Lounge', 'FR-ONE-L', 'Framery One Lounge', 'Soundproof lounge pod with sofa seating', 11500, 'U1', 2],
  ['P3', 'V1', 'C1', 'T2', 'B1', 'Q', 'FR-Q-4', 'Framery Q', 'Meeting pod for up to 4 people', 29000, 'U1', 2],
  ['P23', 'V1', 'C1', 'T2', 'B1', 'Six', 'FR-SIX', 'Framery Six', '', 46000, 'U1', 2],
  ['P4', 'V2', 'C2', 'T4', 'B1', 'Connect', 'FR-CONNECT-1Y', 'Framery Connect', 'Framery Connect workspace licence, 1 year', 600, 'U2', 0],
  ['P5', 'V3', 'C1', 'T3', 'B2', 'MXA920', 'SH-MXA920', 'Shure MXA920', 'Ceiling array microphone, square, white', 16200, 'U1', 2],
  ['P6', 'V3', 'C1', 'T6', 'B2', 'IntelliMix P300', 'SH-P300', 'Shure IntelliMix P300', 'Audio conferencing processor, 8 channels', 7400, 'U1', 2],
  ['P7', 'V3', 'C1', 'T3', 'B2', 'MXW1X', 'SH-MXW1X', 'Shure MXW1X', 'Wireless bodypack transmitter', 2100, 'U1', 2],
  ['P8', 'V4', 'C1', 'T5', 'B3', 'QM55C', 'SAM-QM55C', 'Samsung QM55C', '55" UHD signage display, 24/7, 500 nits', 2460, 'U1', 3],
  ['P9', 'V4', 'C1', 'T5', 'B3', 'QM65C', 'SAM-QM65C', 'Samsung QM65C', '65" UHD signage display, 24/7, 500 nits', 5200, 'U1', 3],
  ['P10', 'V4', 'C1', 'T5', 'B3', 'QM85C', 'SAM-QM85C', 'Samsung QM85C', '85" UHD signage display, 24/7, 500 nits', 9800, 'U1', 3],
  ['P11', 'V5', 'C1', 'T7', 'B4', 'TSW-1070', 'CR-TSW1070', 'Crestron TSW-1070', '10.1" wall-mount touch screen, black', 6100, 'U1', 2],
  ['P12', 'V5', 'C1', 'T6', 'B4', 'CP4N', 'CR-CP4N', 'Crestron CP4N', 'Control system processor with network', 7800, 'U1', 2],
  ['P13', 'V5', 'C2', 'T4', 'B4', 'XiO Cloud', 'CR-XIO-1Y', 'Crestron XiO Cloud', 'XiO Cloud device licence, 1 year', 450, 'U2', 0],
  ['P14', 'V6', 'C1', 'T8', 'B5', 'Rally Bar', 'LG-RALLY', 'Logitech Rally Bar', 'All-in-one video bar with AI viewfinder', 14250, 'U1', 2],
  ['P15', 'V6', 'C1', 'T7', 'B5', 'Tap IP', 'LG-TAP-IP', 'Logitech Tap IP', 'Meeting room touch controller, PoE', 3600, 'U1', 2],
  ['P16', 'V7', 'C1', 'T9', 'B6', 'XT1144', 'BS-XT1144', 'BrightSign XT1144', '4K media player, PoE+', 2100, 'U1', 3],
  ['P17', 'V7', 'C2', 'T4', 'B6', 'BSN.cloud', 'BS-BSN-1Y', 'BrightSign BSN.cloud', 'BSN.cloud content subscription, 1 year', 360, 'U2', 0],
  ['P18', 'V8', 'C0', 'T10', 'B7', 'Installation', 'SRV-INST', 'Installation', 'On-site installation, testing and commissioning', 6500, 'U4', 0],
  ['P19', 'V8', 'C0', 'T11', 'B7', 'Programming', 'SRV-PROG', 'Programming', 'Control system programming and GUI design', 9500, 'U4', 0],
  ['P20', 'V8', 'C5', 'T13', 'B7', 'PM', 'SRV-PM', 'Project management', 'Project management and documentation', 4800, 'U4', 0],
  ['P21', 'V9', 'C4', 'T12', 'B8', 'Freight', 'LOG-FRT', 'Freight', 'Freight, customs clearance and delivery to site', 3500, 'U4', 0],
  ['P22', 'V10', 'C3', 'T14', 'B9', 'Cabling', 'OUT-CBL', 'Structured cabling', 'Structured cabling and containment, per room', 5200, 'U4', 0]
];
const PRODUCTS = ROWS.map(([id, v, c, t, b, model, sku, name, desc, cost, unit, warranty]) => ({ id, v, c, t, b, model, sku, name, desc, cost, unit, warranty }));
const nameOf = (list, id) => (list.find((x) => x.ID === id) || {}).display_value || '';
const match = (id, name, v) => v && (v === id || v.toLowerCase() === String(name).toLowerCase());
export const productById = (id) => PRODUCTS.find((p) => p.id === String(id));

export function mockVendors(q) {
  const size = 50; const page = Math.max(1, Number(q.page) || 1);
  const ids = new Set(PRODUCTS.map((p) => p.v));
  const hits = ALL_VENDORS.filter((v) => ids.has(v.ID) && (!q.search || v.display_value.toLowerCase().includes(q.search.toLowerCase())));
  return { status: 'success', vendors: hits.slice((page - 1) * size, page * size), page, has_more: hits.length > page * size };
}

export function mockSkuOptions(q) {
  const v = ALL_VENDORS.find((x) => x.ID === q.vendor_id || x.display_value.toLowerCase() === String(q.vendor_id || '').toLowerCase());
  const out = { status: 'success', selected: { vendor_id: v ? v.ID : '', category_id: '', type_id: '', brand_id: '', model: '' }, categories: [], types: [], brands: [], models: [], skus: [], units: UNITS };
  if (!v) return out;
  const listed = PRODUCTS.filter((p) => p.v === v.ID);
  out.categories = CATS.filter((c) => listed.some((p) => p.c === c.ID));
  const c = out.categories.find((x) => match(x.ID, x.display_value, q.category_id));
  if (!c) return out;
  out.selected.category_id = c.ID;
  const inCat = listed.filter((p) => p.c === c.ID);
  out.types = [...new Set(inCat.map((p) => p.t))].map((id) => ref(id, TYPES[id])).sort((a, b) => a.display_value.localeCompare(b.display_value));
  const t = out.types.find((x) => match(x.ID, x.display_value, q.type_id));
  if (!t) return out;
  out.selected.type_id = t.ID;
  const inType = inCat.filter((p) => p.t === t.ID);
  out.brands = [...new Set(inType.map((p) => p.b))].map((id) => ref(id, BRANDS[id]));
  const b = out.brands.find((x) => match(x.ID, x.display_value, q.brand_id));
  if (!b) return out;
  out.selected.brand_id = b.ID;
  const inBrand = inType.filter((p) => p.b === b.ID);
  out.models = [...new Set(inBrand.map((p) => p.model))].sort();
  if (out.models.includes(q.model)) out.selected.model = q.model;
  out.skus = inBrand.filter((p) => !out.selected.model || p.model === q.model).map((p) => ({
    ID: p.id, display_value: p.sku, item_name: p.name, description: p.desc, model: p.model,
    vendor: ref(p.v, nameOf(VENDORS, p.v)), unit: ref(p.unit, nameOf(UNITS, p.unit)),
    unit_cost_aed: Math.round(p.cost * 3.6725 / 3.75 * 100) / 100, unit_cost_sar: p.cost, warranty_years: p.warranty
  }));
  return out;
}

// A saved Cost Line Item for one product (same fields as Widget.get_work_packages lines).
let seq = 100;
export const nextLineId = () => '46000000' + String(++seq).padStart(5, '0');
function lineOf(productId, workPackageId, quantity, markup, extendedWarranty = 0) {
  const p = productById(productId);
  const unitPrice = Math.round(p.cost * (1 + markup / 100) * 100) / 100;
  return {
    id: nextLineId(), workPackageId, category: nameOf(CATS, p.c), type: TYPES[p.t], vendor: nameOf(VENDORS, p.v), brand: BRANDS[p.b], model: p.model, sku: p.sku,
    description: p.desc, uom: nameOf(UNITS, p.unit), warranty: p.warranty, productId: p.id,
    ids: { category: p.c, type: p.t, brand: p.b, sku: p.id, vendor: p.v, uom: p.unit, currency: 'CUR_SAR' },
    extendedWarranty, quantity, unitCost: p.cost, markup, unitPrice
  };
}

export function initialWorkPackages(versionId) {
  const wp = (n, name) => ({ id: versionId + '_WP_' + n, code: 'WP' + String(n).padStart(2, '0'), name });
  const [w1, w2, w3] = [wp(1, 'Boardroom AV'), wp(2, 'Training Room'), wp(3, 'Sound Pods & Signage')];
  return {
    status: 'success', versionId, currency: 'SAR', fxMissing: [], workPackages: [w1, w2, w3],
    lines: [
      lineOf('P10', w1.id, 2, 35, 2), lineOf('P5', w1.id, 2, 22), lineOf('P6', w1.id, 1, 25), lineOf('P11', w1.id, 2, 30, 1),
      lineOf('P12', w1.id, 1, 28), lineOf('P13', w1.id, 3, 40), lineOf('P18', w1.id, 1, 40),
      lineOf('P9', w2.id, 4, 30), lineOf('P14', w2.id, 2, 18), lineOf('P15', w2.id, 2, 25), lineOf('P7', w2.id, 4, 30), lineOf('P19', w2.id, 1, 45),
      lineOf('P1', w3.id, 3, 20, 1), lineOf('P3', w3.id, 1, 22), lineOf('P4', w3.id, 3, 60), lineOf('P8', w3.id, 2, 30), lineOf('P16', w3.id, 2, 35),
      lineOf('P17', w3.id, 2, 60), lineOf('P21', w3.id, 1, 15), lineOf('P22', w3.id, 2, 20), lineOf('P20', w3.id, 1, 35)
    ]
  };
}
