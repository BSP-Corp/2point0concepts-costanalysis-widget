/* Consolidated BOQ: the same product across ALL AV packages becomes one line (presentation only — line records are untouched).
   Identity = the product, same rule as Widget.sync_boq: SKU + UoM; without a SKU, Vendor + Category + Brand + Model + UoM;
   without a model either, Vendor + Category + description + UoM. Extended warranty and description do not split a product;
   a product bought with different extended warranties shows them as "None × 1, 1 Year × 2".
   Quantity is summed; Amount = Σ(qty × unit price) of the merged lines, so totals stay exact even if prices differ. */
const norm = (v) => String(v == null ? '' : v).trim().toLowerCase();

export const boqKey = (l) => {
  const sku = norm(l.productId) || norm(l.sku);
  if (sku) return ['SKU', sku, norm(l.uom)].join('|');
  if (norm(l.model)) return ['MODEL', norm(l.vendor), norm(l.category), norm(l.brand), norm(l.model), norm(l.uom)].join('|');
  return ['DESC', norm(l.vendor), norm(l.category), norm(l.description), norm(l.uom)].join('|');
};
const yearsLabel = (y) => (y > 0 ? y + (y === 1 ? ' Year' : ' Years') : 'None');

export function consolidateBoq(wps) {
  const pkgName = new Map((wps.workPackages || []).map((w) => [w.id, w]));
  const rows = new Map();
  (wps.lines || []).forEach((l) => {
    const key = boqKey(l);
    const qty = Number(l.quantity) || 0;
    const price = Number(l.unitPrice) || 0;
    let row = rows.get(key);
    if (!row) {
      row = { key, category: l.category, type: l.type, vendor: l.vendor, brand: l.brand, model: l.model, sku: l.sku, description: l.description,
        uom: l.uom, warranty: l.warranty, extendedWarranty: l.extendedWarranty, quantity: 0, amount: 0, lineIds: [], packages: [], ext: new Map() };
      rows.set(key, row);
    }
    row.quantity += qty;
    row.amount += qty * price;
    row.lineIds.push(l.id);
    const years = Math.max(0, Math.round(Number(l.extendedWarranty) || 0));
    row.ext.set(years, (row.ext.get(years) || 0) + qty);
    const w = pkgName.get(l.workPackageId);
    const p = row.packages.find((x) => x.id === l.workPackageId);
    if (p) p.qty += qty; else row.packages.push({ id: l.workPackageId, code: w ? w.code : '', name: w ? w.name : '', qty });
    ['vendor', 'type', 'description'].forEach((f) => { if (!row[f] && l[f]) row[f] = l[f]; });   // first non-empty detail wins
  });
  const out = [...rows.values()].map((r) => {
    const ext = [...r.ext.entries()].sort((a, b) => a[0] - b[0]);
    const mixed = ext.length > 1;
    return { ...r, extendedWarranty: mixed ? null : ext.length ? ext[0][0] : 0,
      extendedText: mixed ? ext.map(([y, q]) => yearsLabel(y) + ' × ' + q).join(', ') : '', unitPrice: r.quantity ? r.amount / r.quantity : 0 };
  });
  return out.sort((a, b) => norm(a.category).localeCompare(norm(b.category)) || norm(a.brand).localeCompare(norm(b.brand)) || norm(a.model).localeCompare(norm(b.model)));
}
