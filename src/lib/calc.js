import { MARGIN_BANDS, ENTITY_TAX_RATE } from '../config/constants.js';
import { categoryList, categoryColor } from './categories.js';

const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// Summary rows: all categories of the Category form (0 when empty), in Creator's Category order,
// then any other category found in the totals (e.g. "Uncategorised"), so no amount is ever dropped.
export function buildSummary(categoryTotals) {
  const byCat = new Map();
  (categoryTotals || []).forEach((t) => {
    const prev = byCat.get(t.category) || { cost: 0, price: 0 };
    byCat.set(t.category, { cost: prev.cost + (Number(t.cost) || 0), price: prev.price + (Number(t.price) || 0) });
  });
  const master = categoryList();
  const known = new Set(master.map((c) => c.name));
  const order = [...master.map((c) => ({ key: c.name, id: c.id })), ...[...byCat.keys()].filter((k) => !known.has(k)).map((key) => ({ key, id: '' }))]
    .map((c) => ({ ...c, color: categoryColor(c.key) }));
  let cost = 0, price = 0;
  const rows = order.map(({ key, id, color }) => {
    const t = byCat.get(key) || { cost: 0, price: 0 };
    cost += t.cost; price += t.price;
    return { category: key, categoryId: id, color, cost: t.cost, price: t.price, profit: t.price - t.cost };
  });
  // Every category of the Category form is listed (0 when it has no line items yet), so the full set shows from the start.
  rows.forEach((r) => {
    r.costShare = cost > 0 ? (r.cost * 100) / cost : 0;
    r.margin = r.price > 0 ? (r.profit * 100) / r.price : null;
  });
  const total = { cost, price, profit: price - cost, margin: price > 0 ? ((price - cost) * 100) / price : null };
  return { rows, total };
}

export function marginBand(margin) {
  if (margin == null) return null;
  return MARGIN_BANDS.find((b) => margin < b.max);
}

export function lineMath(l) {
  const totalCost = l.quantity * l.unitCost;
  const totalPrice = l.quantity * l.unitPrice;
  const unitProfit = l.unitPrice - l.unitCost;
  return {
    totalCost, totalPrice, unitProfit,
    totalProfit: totalPrice - totalCost,
    margin: l.unitPrice > 0 ? (unitProfit * 100) / l.unitPrice : null
  };
}

// Tax rate of the quote's entity (UAE 5%, Saudi Arabia 15%); Creator's own value only for an entity not in the list.
export const entityTaxRate = (context) => {
  const rate = ENTITY_TAX_RATE[String((context && context.entity) || '').toUpperCase()];
  return rate != null ? rate : Number(context && context.tax && context.tax.rate) || 0;
};
// Every line is taxed at the entity rate (a rate stored on a line or its product no longer overrides it).
export const taxRateOf = (l, entityRate) => Number(entityRate) || 0;
// Overall tax = Σ line total price × the line's tax rate.
export function taxTotal(lines, countryRate) {
  return (lines || []).reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0) * taxRateOf(l, countryRate) / 100, 0);
}

export function workPackageTotals(lines) {
  let cost = 0, price = 0;
  lines.forEach((l) => { cost += l.quantity * l.unitCost; price += l.quantity * l.unitPrice; });
  return { cost, price, profit: price - cost, margin: price > 0 ? ((price - cost) * 100) / price : null };
}

// Amount = % × quote value incl. tax (base). When the % add up to 100, the last milestone takes the rounding difference
// so the amounts add up exactly to the base.
export function milestoneRows(terms, base) {
  const total = r2(Number(base) || 0);
  const pct = r2(terms.reduce((s, t) => s + (Number(t.percentage) || 0), 0));
  let sum = 0;
  const rows = terms.map((t, i) => {
    const amount = i === terms.length - 1 && pct === 100 ? r2(total - sum) : r2((total * (Number(t.percentage) || 0)) / 100);
    sum = r2(sum + amount);
    return { ...t, amount };
  });
  return { rows, pct, amount: r2(sum) };
}

// New (draft) line items: unit price follows unit cost × (1 + markup %); editing the unit price back-solves the markup.
// Totals, profit and margin are never stored: lineMath / workPackageTotals derive them, so every view stays consistent.
export function applyLineEdit(line, field, value) {
  // Amount (line total price) is derived, never stored: editing it sets the unit price = amount ÷ quantity.
  if (field === 'amount') {
    const qty = Number(line.quantity) || 0;
    return applyLineEdit(line, 'unitPrice', qty > 0 ? (Number(value) || 0) / qty : 0);
  }
  const next = { ...line, [field]: value };
  if (field === 'unitCost' || field === 'markup') next.unitPrice = (Number(next.unitCost) || 0) * (1 + (Number(next.markup) || 0) / 100);
  if (field === 'unitPrice' && next.unitCost > 0) next.markup = r2(((Number(next.unitPrice) || 0) / next.unitCost - 1) * 100);
  return next;
}

// Category totals of a set of lines, same shape as versions[].categoryTotals.
export function categoryTotalsOf(lines) {
  const by = new Map();
  (lines || []).forEach((l) => {
    const t = by.get(l.category) || { category: l.category, cost: 0, price: 0 };
    t.cost += (Number(l.quantity) || 0) * (Number(l.unitCost) || 0);
    t.price += (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0);
    by.set(l.category, t);
  });
  return [...by.values()];
}

// Version numbers: digits of the Creator Version field when they look like a version (1–999),
// otherwise the position by creation date — never a record ID.
export function normalizeVersions(versions) {
  const byDate = [...(versions || [])].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const rank = new Map(byDate.map((v, i) => [v.id, i + 1]));
  return (versions || []).map((v) => {
    const n = Number(v.version);
    return { ...v, version: Number.isInteger(n) && n > 0 && n < 1000 ? n : rank.get(v.id) };
  });
}

// Internal Creator record IDs (long digit strings) are never shown to users.
export const isRecordId = (v) => /^\d{10,}$/.test(String(v || '').trim());
