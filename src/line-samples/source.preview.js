/* Line Item samples only (never packed): the widget's own data source (static mode), plus an in-memory store so that
   Update Changes really keeps the saved Cost Line Items and the soft refresh shows them, the way Creator would. */
import { BUNDLE } from '../data/staticCostAnalysis.js';
import { getCostAnalysis as baseBundle, saveVersion as baseSave } from '../api/source.js';
import { categoryTotalsOf } from '../lib/calc.js';
import { initialWorkPackages, nextLineId, productById } from './data.preview.js';

export * from '../api/source.js';

BUNDLE.costing.quotes.forEach((q) => { q.status = 'Draft'; });   // sample quote stays editable
const stores = new Map();
const created = [];
const clone = (x) => JSON.parse(JSON.stringify(x));
const storeOf = (id) => {
  if (!stores.has(String(id))) stores.set(String(id), initialWorkPackages(String(id)));
  return stores.get(String(id));
};

export function getWorkPackages(versionId) {
  return Promise.resolve(clone(storeOf(versionId)));
}

export function getCostAnalysis(params) {
  return baseBundle(params).then((b) => ({
    ...b,
    costing: {
      ...b.costing, boqIssues: [],
      versions: [...b.costing.versions, ...created].map((v) => ({ ...v, categoryTotals: categoryTotalsOf(storeOf(v.id).lines) }))
    }
  }));
}

const n2 = (v) => Number(v) || 0;
function toLine(row, workPackageId, id, prev) {
  const p = productById(row.SKU.ID);
  return {
    id, workPackageId,
    category: row.Category.name, type: row.Type_field.name, vendor: row.Vendor.name, brand: row.Brand.name, model: row.Model, sku: row.SKU.name,
    productId: row.SKU.ID, description: row.Item_Description, uom: row.Unit_of_Measurement.name,
    warranty: p ? p.warranty : prev ? prev.warranty : 0,
    ids: { category: row.Category.ID, type: row.Type_field.ID, brand: row.Brand.ID, sku: row.SKU.ID, vendor: row.Vendor.ID, uom: row.Unit_of_Measurement.ID, currency: row.Currency.ID },
    extendedWarranty: n2(row.Extended_Warranty), quantity: n2(row.Quantity), unitCost: n2(row.Unit_Cost_AED), markup: n2(row.Mark_Up), unitPrice: n2(row.Unit_Price)
  };
}

function applyRows(data, rows, removedIds, fresh) {
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const packageNamed = (name) => {
    let w = data.workPackages.find((x) => same(x.name, name));
    if (!w) {
      const no = Math.max(0, ...data.workPackages.map((x) => Number(String(x.code).replace(/\D/g, '')) || 0)) + 1;
      w = { id: data.versionId + '_WP_' + no + '_' + Date.now(), code: 'WP' + String(no).padStart(2, '0'), name: String(name).trim() };
      data.workPackages.push(w);
    }
    return w;
  };
  data.lines = data.lines.filter((l) => !removedIds.includes(String(l.id)));
  (rows || []).forEach((row) => {
    const name = row.Work_Package || 'General';
    const prev = !fresh && row.id ? data.lines.find((l) => String(l.id) === String(row.id)) : null;
    if (prev) {
      const w = data.workPackages.find((x) => x.id === prev.workPackageId);
      if (w && !same(w.name, name) && !data.workPackages.some((x) => x !== w && same(x.name, name))) w.name = String(name).trim();   // renamed package
      const line = toLine(row, packageNamed(name).id, prev.id, prev);
      data.lines = data.lines.map((l) => (l.id === prev.id ? line : l));
      return;
    }
    data.lines.push(toLine(row, packageNamed(name).id, nextLineId(), null));
  });
  data.workPackages = data.workPackages.filter((w) => data.lines.some((l) => l.workPackageId === w.id));
}

export function saveVersion(payload) {
  return baseSave(payload).then((r) => {
    const e = payload.estimate;
    if (e.action === 'update') applyRows(storeOf(e.estimate_id), e.Costing_Line, e.removed_ids || [], false);
    if (e.action === 'create') {
      const id = String(r.estimate_id);
      const data = { ...clone(storeOf(e.estimate_id)), versionId: id, workPackages: clone(storeOf(e.estimate_id).workPackages), lines: [] };
      stores.set(id, data);
      applyRows(data, e.Costing_Line, [], true);
      const no = Number(String(e.next_version_hint || '').replace(/\D/g, '')) || created.length + 2;
      created.push({ id, version: no, name: '', label: 'QT-26091 - V' + no, history: '', isCurrent: false, createdAt: new Date().toISOString() });
    }
    return r;
  });
}
