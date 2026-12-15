/* Logistics math (Cost Analysis → Logistics tab). Pure functions, no React, so they can be checked against the design numbers.
   Same freight rule as the Creator function Logistics.Calculate_Freight:
     chargeable kg = highest of actual kg, LED kg (m² × LED weight) and volumetric kg
       (Air CBM × 1,000,000 / Air divisor · Courier CBM × 1,000,000 / Courier divisor · Sea CBM × kg per CBM; Road (GCC) = Sea)
     freight = forwarder quote when entered, else chargeable kg × the mode's AED / kg.
   Freight is split onto the shipment's work package lines by goods value; customs % is per line, on goods + freight (CIF);
   price = cost / (1 − margin). Fees, local transport and site delivery are split onto the work packages by goods value. */

export const MODES = ['Air', 'Sea', 'Courier', 'We collect', 'In our stock', 'Road (GCC)'];
export const FREIGHT_MODES = ['Air', 'Sea', 'Courier', 'Road (GCC)'];          // modes that need a weight (or a quote)
// Sourcing: stored text → label. "EXW Free zone" keeps the words "free zone" that Logistics.Create_Shipment_Fees looks for.
export const SOURCING = [
  { value: 'Import', label: 'Import', tone: 'imp' },
  { value: 'EXW', label: 'EXW', tone: 'exw' },
  { value: 'EXW Free zone', label: 'EXW-FZ', tone: 'exw' },
  { value: '2.0 Stock', label: '2.0 Stock', tone: 'stk' }
];
export const sourcingOf = (v) => SOURCING.find((s) => s.value.toLowerCase() === String(v || '').toLowerCase()) || null;
export const isFreeZone = (v) => /free\s*zone|fz/i.test(String(v || ''));
// Customs % a line starts with when none is saved: imports and free-zone pickups 5 %, local EXW and own stock 0 %.
export const defaultCustoms = (sourcing) => (/^import$/i.test(String(sourcing || '')) || isFreeZone(sourcing) ? 5 : 0);

export const SETTING_UNITS = { 'LED weight': 'kg/m²', 'Air volumetric': 'cm³', 'Courier volumetric': 'cm³', 'Sea kg per CBM': 'kg', 'Default margin': '%' };
export const SETTING_LABELS = { 'Air volumetric': 'Air volumetric ÷', 'Courier volumetric': 'Courier volumetric ÷', 'Sea kg per CBM': 'Sea · kg per CBM' };
export const SETTING_DEFAULTS = { 'LED weight': 45, 'Air volumetric': 6000, 'Courier volumetric': 5000, 'Sea kg per CBM': 1000, 'Default margin': 40 };
export const ZONES = ['Zone 1', 'Zone 2', 'Zone 3', 'Zone 4', 'Fork lift'];

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

// Settings rows → lookups (missing rows fall back to the defaults, like the Creator function).
export function readSettings(s) {
  const other = { ...SETTING_DEFAULTS };
  (s && s.other || []).forEach((o) => { if (num(o.value) > 0) other[o.setting] = num(o.value); });
  const rate = {};
  (s && s.freight || []).forEach((f) => { rate[f.mode] = num(f.rate); });
  return { other, rate, margin: Math.min(95, Math.max(0, other['Default margin'])) / 100 };
}

export const priceOf = (cost, margin) => (margin >= 1 ? cost : cost / (1 - margin));

// One shipment: chargeable kg, rate, freight, "needs kg".
export function shipmentFreight(sh, cfg) {
  const mode = sh.mode || '';
  if (!FREIGHT_MODES.includes(mode)) return { chargeable: null, rate: null, freight: 0, quoted: false, needsKg: false };
  const rateMode = mode === 'Road (GCC)' ? 'Sea' : mode;
  const o = cfg.other;
  const actual = num(sh.weightKg);
  const led = num(sh.ledSqm) * num(o['LED weight']);
  const cbm = num(sh.cbm);
  const vol = rateMode === 'Air' ? cbm * 1e6 / (num(o['Air volumetric']) || 6000)
    : rateMode === 'Courier' ? cbm * 1e6 / (num(o['Courier volumetric']) || 5000)
      : cbm * num(o['Sea kg per CBM']);
  const chargeable = r2(Math.max(actual, led, vol));
  const rate = num(cfg.rate[rateMode]);
  const quote = num(sh.quoteAmount);
  if (quote > 0) return { chargeable: chargeable || null, rate, freight: quote, quoted: true, needsKg: false };
  return { chargeable: chargeable || null, rate, freight: r2(chargeable * rate), quoted: false, needsKg: chargeable <= 0 };
}

/* Shipments with their lines.
   shipments: [{ key, …saved inputs }] already grouped one per vendor; each has lines: [{ id, goods, customsPct|null, … }]. */
export function computeShipments(shipments, cfg) {
  const m = cfg.margin;
  const rows = shipments.map((sh) => {
    const f = shipmentFreight(sh, cfg);
    const goods = sh.lines.reduce((s, l) => s + num(l.goods), 0);
    const lines = sh.lines.map((l) => {
      const share = goods > 0 ? f.freight * num(l.goods) / goods : (sh.lines.length ? f.freight / sh.lines.length : 0);
      const pct = l.customsPct == null || l.customsPct === '' ? defaultCustoms(sh.sourcing) : num(l.customsPct);
      // A shipment still waiting for its weight counts nothing yet (shown as "–"), as in the design.
      const customs = f.needsKg ? 0 : (num(l.goods) + share) * pct / 100;
      const total = share + customs;
      return { ...l, freight: share, pct, customs, total, price: priceOf(total, m) };
    });
    const customs = lines.reduce((s, l) => s + l.customs, 0);
    const total = f.freight + customs;
    return { ...sh, ...f, goods, lines, customs, total, price: priceOf(total, m) };
  });
  const sum = (k) => rows.reduce((s, r) => s + num(r[k]), 0);
  return { rows, goods: sum('goods'), freight: sum('freight'), customs: sum('customs'), total: sum('total'), price: sum('price'), needsKg: rows.filter((r) => r.needsKg) };
}

export const transportTotal = (rows) => rows.reduce((s, t) => s + num(t.qty) * num(t.rate), 0);
export const feesTotal = (rows) => rows.reduce((s, f) => s + num(f.qty) * num(f.rate), 0);

// Freight & customs follow the lines; fees, transport and site delivery split by goods value.
export function allocate(packages, shipCalc, shared, margin) {
  const byWp = new Map(packages.map((w) => [w.id, { ...w, goods: 0, direct: 0 }]));
  shipCalc.rows.forEach((sh) => sh.lines.forEach((l) => {
    const w = byWp.get(l.workPackageId);
    if (w) { w.goods += num(l.goods); w.direct += l.total; }
  }));
  const goodsAll = [...byWp.values()].reduce((s, w) => s + w.goods, 0);
  const rows = [...byWp.values()].filter((w) => w.goods > 0).map((w) => {
    const sharedPart = goodsAll > 0 ? shared * w.goods / goodsAll : 0;
    const cost = w.direct + sharedPart;
    const price = priceOf(cost, margin);
    return { ...w, shared: sharedPart, cost, price, ofGoods: w.goods > 0 ? price * 100 / w.goods : 0 };
  });
  const cost = rows.reduce((s, r) => s + r.cost, 0);
  const price = priceOf(cost, margin);
  return { rows, goods: goodsAll, direct: rows.reduce((s, r) => s + r.direct, 0), shared: rows.reduce((s, r) => s + r.shared, 0), cost, price, ofGoods: goodsAll > 0 ? price * 100 / goodsAll : 0 };
}

// "Applies to" text of a fee from the rates it has (Air / Sea / Free zone).
export function feeAppliesTo(f) {
  const parts = [];
  if (num(f.air) > 0) parts.push('Air shipments');
  if (num(f.sea) > 0) parts.push('Sea shipments');
  if (num(f.fz) > 0) parts.push('Free zone pickups');
  return parts.join(' · ');
}

// Movements a quote usually needs, from its shipments (used once, when the table is empty).
export function suggestTransport(shipCalc, places, cfgZones) {
  const wh = places.warehouses[0] || '2.0 warehouse';
  const zoneRate = (z) => num((cfgZones.find((x) => x.zone === z) || {}).rate);
  const out = [];
  shipCalc.rows.forEach((sh) => {
    if (!sh.vendor) return;
    if (sh.mode === 'Air' || sh.mode === 'Courier') out.push({ movement: 'Collection · ' + sh.vendor, from: 'DXB airport cargo', to: wh, zone: 'Zone 1' });
    else if (sh.mode === 'Sea' || sh.mode === 'Road (GCC)') out.push({ movement: 'Collection · ' + sh.vendor, from: 'Jebel Ali port', to: wh, zone: 'Zone 3' });
    else if (sh.mode === 'We collect') out.push({ movement: 'Pickup · ' + sh.vendor, from: sh.origin || '', to: wh, zone: isFreeZone(sh.sourcing) ? 'Zone 3' : 'Zone 1' });
  });
  if (shipCalc.rows.some((sh) => sh.mode === 'Sea')) out.push({ movement: 'Fork lift · unloading', from: 'Container · Jebel Ali port', to: wh, zone: 'Fork lift' });
  out.push({ movement: 'Delivery to site', from: wh, to: places.site || 'Site', zone: 'Zone 1' });
  return out.map((t, i) => ({ ...t, qty: 1, rate: zoneRate(t.zone), sort: i + 1 }));
}
