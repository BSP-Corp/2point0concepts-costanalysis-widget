/* Builds the body of Widget.createupdateestimate (Custom API Widget_Create_Update_Quote):
   {"estimate":{ action, estimate_id, scope{…}, Total_Cost, Sub_Total, Total, Gross_Margin,
                 Payment_Milestone[], Price_Summary[], Costing_Line[] }}
   Keys are the Creator field link names the function reads. Lookups are sent as {"ID": "<id or empty>", "name": "<display value>"}:
   the function uses ID when present, else resolves the name. All amounts are in the Estimate's BASE currency. */
import { lineMath, taxTotal, milestoneRows } from './calc.js';

const r2 = (x) => Math.round(((Number(x) || 0) + Number.EPSILON) * 100) / 100;
const ref = (id, name) => ({ ID: id ? String(id) : '', name: name == null ? '' : String(name) });
const SCOPE_FIELD = { av: 'Audio_Visual_Scope', software: 'Software_License_Scope', signature: 'Digital_Signature_Scope', maintenance: 'Maintainence_Contract_Scope', terms: 'Terms_and_Conditions' };

function costingLine(l, wpName, base, baseId, edited) {
  const m = lineMath(l);
  const ids = l.ids || {};
  const row = {
    Work_Package: wpName || 'General',
    Vendor: ref(ids.vendor, l.vendor),
    Category: ref(ids.category, l.category),
    Type_field: ref(ids.type, l.type),
    Brand: ref(ids.brand, l.brand),
    SKU: ref(ids.sku || l.productId, l.sku),
    Model: l.model || '',
    Item_Description: l.description || '',
    Unit_of_Measurement: ref(ids.uom, l.uom),
    Division: ref(ids.division, l.division),
    Quantity: Number(l.quantity) || 0,
    Mark_Up: r2(l.markup),
    Currency: ref(ids.currency || baseId, base),
    Unit_Cost_AED: r2(l.unitCost),
    Unit_Price: r2(l.unitPrice),
    Unit_Profit: r2(m.unitProfit),
    Total_Cost: r2(m.totalCost),
    Total_Price: r2(m.totalPrice),
    Total_Profit: r2(m.totalProfit),
    Margin: m.margin == null ? 0 : r2(m.margin),
    Extended_Warranty: Math.max(0, Math.round(Number(l.extendedWarranty) || 0))   // line only; the Product's Warranty is never written
  };
  if (!l.isNew) row.id = String(l.id);       // existing Costing_Lineitem record
  if (edited) { row.edited = true; row.isEdited = true; }   // update (incl. Model / UoM changes): the function writes these values into that record
  return row;
}

/* action: 'create' | 'update'
   version: the selected version (its Estimate record is the source of a create / the target of an update)
   opened: true when the selected version is the Estimate the page was opened on (its scopes and milestones are loaded) */
export function buildVersionPayload({ action, version, nextVersionHint, opened, costing, summary, wps, base, baseId, changes, editedIds, removedIds, duplicate, history, expiryDate }) {
  const wpName = new Map((wps.workPackages || []).map((w) => [w.id, w.name]));
  const edited = new Set(editedIds || []);
  // create / duplicate: every line of the version as currently shown (deleted lines excluded, edits applied)
  // update: only new lines + Creator lines that received first values (no duplicates, nothing else touched)
  const lines = (wps.lines || []).filter((l) => action !== 'update' || l.isNew || edited.has(l.id));
  const total = summary.total;
  const estimate = {
    action,
    estimate_id: String(version.id),
    changes: action === 'duplicate' ? 1 : (changes ? changes.count : 0),
    version_hint: version.label || 'V' + version.version,
    next_version_hint: nextVersionHint,
    Total_Cost: r2(total.cost),
    Sub_Total: r2(total.price),
    Total: r2(total.price),
    Gross_Margin: total.margin == null ? 0 : r2(total.margin),
    Tax_Amount: r2(taxTotal(wps.lines, wps.tax && wps.tax.rate)),   // every line of the version (not only the changed ones)
    Price_Summary: summary.rows.filter((r) => r.cost || r.price).map((r) => ({
      Description: ref(r.categoryId, r.category),
      Cost: r2(r.costShare), Total_Cost: r2(r.cost), Total_price: r2(r.price), PROFIT: r2(r.profit), MARGIN: r.margin == null ? 0 : r2(r.margin)
    })),
    Costing_Line: lines.map((l) => costingLine(l, wpName.get(l.workPackageId), base, baseId, action === 'update' && edited.has(l.id)))
  };
  estimate.package_order = (wps.workPackages || []).map((w) => w.name);   // AV package order as shown → Costing_Lineitem.Package_Order
  if (action === 'update') estimate.removed_ids = (removedIds || []).filter((id) => /^\d+$/.test(String(id))).map(String);   // lines deleted in place
  estimate.history = history || [];                            // [{kind, field, item, from, to, text}] → Estimate.History_Notes
  if (action === 'create' || action === 'duplicate') estimate.Expiry_Date = expiryDate || '';   // dd-MMM-yyyy; required for a new version
  if (action === 'duplicate') estimate.duplicate = duplicate;   // {deal_id, project_reference, date: dd-MMM-yyyy}
  // Scopes / milestones are only loaded for the opened Estimate; for another version the function keeps the record's own values.
  if (opened) {
    estimate.scope = {};
    (costing.scopes || []).forEach((s) => { if (SCOPE_FIELD[s.key]) estimate.scope[SCOPE_FIELD[s.key]] = s.html || ''; });
    const grand = total.grand != null ? total.grand : total.price + taxTotal(wps.lines, wps.tax && wps.tax.rate);   // total price + tax
    estimate.Payment_Milestone = milestoneRows(costing.paymentTerms || [], grand).rows.map((t) => {
      const row = { MILESTONES: t.name || 'Milestone ' + t.milestone, Percentage: r2(t.percentage), AMOUNT: r2(t.amount), Terms: t.terms || '' };
      if (t.id && /^\d+$/.test(String(t.id))) row.id = String(t.id);
      return row;
    });
  }
  return { estimate };
}

// Every new or edited line needs something to save: a SKU or a description, and a quantity above 0.
export const incompleteLines = (lines) => (lines || []).filter((l) => !(l.productId || String(l.sku || '').trim() || String(l.description || '').trim()) || !(Number(l.quantity) > 0));
