/* Static mode only — mirrors Widget.get_sku_options (Custom API Widget_Get_Option_SKU_Included_ALL) on sample Product
   records, so the cascade and the large-list SKU search can be tested without Creator. Includes 130 SKUs for one model. */
const cat = (id, name) => ({ ID: id, display_value: name });
const CATS = [cat('C1', 'Hardware'), cat('C2', 'Software')];
const TYPES = { T1: 'Acoustic Pod', T2: 'Meeting Pod', T3: 'Microphone', T4: 'Licence' };
const BRANDS = { B1: 'Framery', B2: 'Shure' };
const base = [
  { c: 'C1', t: 'T1', b: 'B1', model: 'One Compact', sku: 'FR-ONE-C', name: 'Framery One Compact', desc: 'Smart soundproof office pod, single person', cost: 840 },
  { c: 'C1', t: 'T1', b: 'B1', model: 'One Lounge', sku: 'FR-ONE-L', name: 'Framery One Lounge', desc: 'Soundproof lounge pod with sofa seating', cost: 1150 },
  { c: 'C1', t: 'T2', b: 'B1', model: 'Q', sku: 'FR-Q-4', name: 'Framery Q', desc: 'Meeting pod for up to 4 people', cost: 2900 },
  { c: 'C1', t: 'T3', b: 'B2', model: 'MXA920', sku: 'SH-MXA920', name: 'Shure MXA920', desc: 'Ceiling array microphone, square', cost: 16200 },
  { c: 'C2', t: 'T4', b: 'B1', model: 'Connect', sku: 'FR-CONNECT-1Y', name: 'Framery Connect', desc: 'Framery Connect workspace licence', cost: 6000 }
];
const finishes = ['White', 'Black', 'Aluminium', 'Graphite', 'Custom'];
for (let i = 1; i <= 130; i += 1) {   // large SKU set: Hardware → Microphone → Shure → MXA910
  base.push({ c: 'C1', t: 'T3', b: 'B2', model: 'MXA910', sku: 'SH-MXA910-' + String(i).padStart(3, '0'), name: 'Shure MXA910 ' + finishes[i % 5] + ' #' + i, desc: 'Ceiling array microphone, ' + finishes[i % 5].toLowerCase() + ' finish, kit ' + i, cost: 14500 + i * 10 });
}
// Countries each product is listed for (Product.Country1): Framery pods in both, Shure MXA910 kits UAE only, MXA920 Saudi only.
const COUNTRIES = (p) => (p.model === 'MXA910' ? ['CTY_UAE'] : p.model === 'MXA920' ? ['CTY_KSA'] : ['CTY_UAE', 'CTY_KSA']);
const PRODUCTS = base.map((p, i) => ({ ...p, id: 'P' + (i + 1), countries: COUNTRIES(p) }));
const VENDORS = [{ ...cat('V3', 'AV Distribution'), books_ok: false }, cat('V2', 'Framery'), cat('V1', 'Framery Middle East')];   // AV Distribution: no Books ID for the org
// Vendor master with 260 records (more than one Creator page) for the paged vendor list.
const ALL_VENDORS = [...VENDORS, ...Array.from({ length: 257 }, (_, i) => cat('VX' + (i + 1), 'Vendor ' + String(i + 1).padStart(3, '0') + ' Trading LLC'))]
  .sort((a, b) => a.display_value.localeCompare(b.display_value));
const vendorOf = (p) => (p.b === 'B2' ? VENDORS[0] : p.c === 'C2' ? VENDORS[1] : VENDORS[2]);
// Active vendors of the quote's country (Vendors → Country): any of them can supply an item.
export function mockVendors(q) {
  const size = 200; const page = Math.max(1, Number(q.page) || 1);
  const hits = ALL_VENDORS.filter((v) => (!q.search || v.display_value.toLowerCase().includes(q.search.toLowerCase())));
  return { status: 'success', vendors: hits.slice((page - 1) * size, page * size), page, has_more: hits.length > page * size };
}
export function mockVendorCheck(q) {
  const v = ALL_VENDORS.find((x) => x.ID === q.vendor_id);
  return { status: 'success', vendor_id: v ? v.ID : '', books_ok: !(v && v.books_ok === false) };
}
const UNITS = [cat('U2', 'licence'), cat('U3', 'set'), cat('U1', 'unit')];

const match = (id, name, v) => v && (v === id || v.toLowerCase() === String(name).toLowerCase());

export function mockSkuOptions(q) {
  const v = ALL_VENDORS.find((x) => x.ID === q.vendor_id || x.display_value.toLowerCase() === String(q.vendor_id || '').toLowerCase());
  const out = { status: 'success', selected: { vendor_id: v ? v.ID : '', category_id: '', type_id: '', brand_id: '', model: '' }, categories: [], types: [], brands: [], models: [], skus: [], units: UNITS };
  const inCountry = PRODUCTS.filter((p) => !q.country_id || p.countries.includes(q.country_id));
  const own = v ? inCountry.filter((p) => vendorOf(p).ID === v.ID) : [];
  const listed = own.length ? own : inCountry;   // a vendor without items lists every item (like Creator)
  out.categories = CATS.filter((c) => listed.some((p) => p.c === c.ID));   // only categories that have products (for the vendor, if one is given)
  const c = out.categories.find((x) => match(x.ID, x.display_value, q.category_id));
  if (!c) return out;
  out.selected.category_id = c.ID;
  const inCat = listed.filter((p) => p.c === c.ID);
  out.types = [...new Set(inCat.map((p) => p.t))].map((id) => cat(id, TYPES[id])).sort((a, b) => a.display_value.localeCompare(b.display_value));
  const t = out.types.find((x) => match(x.ID, x.display_value, q.type_id));
  if (!t) return out;
  out.selected.type_id = t.ID;
  const inType = inCat.filter((p) => p.t === t.ID);
  out.brands = [...new Set(inType.map((p) => p.b))].map((id) => cat(id, BRANDS[id]));
  const b = out.brands.find((x) => match(x.ID, x.display_value, q.brand_id));
  if (!b) return out;
  out.selected.brand_id = b.ID;
  const inBrand = inType.filter((p) => p.b === b.ID);
  out.models = [...new Set(inBrand.map((p) => p.model))].sort();
  if (out.models.includes(q.model)) out.selected.model = q.model;
  out.skus = inBrand.filter((p) => !out.selected.model || p.model === q.model).map((p) => ({
    ID: p.id, display_value: p.sku, spec_sheet: (DOCS[p.id] || {}).spec || '', certifications: (DOCS[p.id] || {}).cert || '', item_name: p.name, description: p.desc, model: p.model,
    vendor: vendorOf(p),
    unit: p.c === 'C2' ? UNITS[0] : UNITS[2],
    unit_cost_aed: Math.round(p.cost * 3.6725 / 3.75 * 100) / 100, unit_cost_sar: p.cost, warranty_years: p.c === 'C2' ? 0 : p.t === 'T3' ? 1 : 2
  }));
  return out;
}

// 2PO-I110: search without a category (get_sku_options list "search"): model / SKU / name / description, quote's country, 30 max.
// Whole hardware list for the Model column: empty text = every item, 100 per page; typed text narrows it. 180 extra demo items show paging.
const EXTRA = Array.from({ length: 180 }, (_, i) => ({ id: 'PX' + (i + 1), sku: 'DEMO-' + String(i + 1).padStart(3, '0'), name: 'Demo item ' + (i + 1), desc: 'Demo hardware item ' + (i + 1),
  model: i < 5 ? '' : 'Model ' + String(i + 1).padStart(3, '0'), c: 'C1', t: 'T1', b: 'B1', cost: 100 + i, countries: ['CTY_UAE', 'CTY_KSA'] }));
const DOCS = { P1: { spec: '1702283749123_Framery One Compact - Spec Sheet.pdf', cert: '1702283749124_Framery One Compact - CE Certificate.pdf' } };
export function mockSkuSearch(q) {
  const t = String(q.search || '').trim().toLowerCase();
  const size = 100; const page = Math.max(1, Number(q.page) || 1);
  const all = [...PRODUCTS, ...EXTRA].filter((p) => (!q.country_id || p.countries.includes(q.country_id)) && (t ? true : String(p.model).trim()) && (!t || [p.model, p.sku, p.name, p.desc].some((x) => String(x).toLowerCase().includes(t))))
    .sort((a, b) => String(a.model).localeCompare(String(b.model)));
  const hits = all.slice((page - 1) * size, page * size);
  return { status: 'success', page, has_more: all.length > page * size, skus: hits.map((p) => ({
    ID: p.id, display_value: p.sku, spec_sheet: (DOCS[p.id] || {}).spec || '', certifications: (DOCS[p.id] || {}).cert || '',
    item_name: p.name, description: p.desc, model: p.model, vendor: vendorOf(p),
    unit: p.c === 'C2' ? UNITS[0] : UNITS[2], unit_cost_aed: Math.round(p.cost * 3.6725 / 3.75 * 100) / 100, unit_cost_sar: p.cost,
    warranty_years: p.c === 'C2' ? 0 : p.t === 'T3' ? 1 : 2,
    category: cat(p.c, CATS.find((c) => c.ID === p.c).display_value), type: cat(p.t, TYPES[p.t]), brand: cat(p.b, BRANDS[p.b])
  })) };
}
export function mockProductFile(q) {
  const d = DOCS[q.product_id] || {};
  const v = q.field === 'Spec_Sheet' ? d.spec : d.cert;
  if (!v) return { status: 'error', message: 'No file on this item' };
  return { status: 'success', name: v.replace(/^\d+_/, ''), content: btoa('%PDF-1.4\n% demo ' + v + '\n%%EOF') };
}
