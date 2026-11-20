import { yearsText, avCode } from './format.js';
import { consolidateBoq } from './boq.js';

// Unpriced BOQ (no cost / price columns), consolidated across AV packages like the BOQ panel.
const COLUMNS = [
  ['Category', (r) => r.category], ['Type', (r) => r.type], ['Vendor', (r) => r.vendor], ['Brand', (r) => r.brand], ['SKU', (r) => r.sku],
  ['Model', (r) => r.model], ['Description', (r) => r.description], ['UoM', (r) => r.uom], ['Quantity', (r) => r.quantity],
  ['Warranty', (r) => yearsText(r.warranty, '')], ['Extended Warranty', (r) => r.extendedText || yearsText(r.extendedWarranty, '')],
  ['Total Coverage', (r) => (r.extendedText ? 'Varies' : yearsText((Number(r.warranty) || 0) + (Number(r.extendedWarranty) || 0), ''))],
  ['AV Packages', (r) => r.packages.map((p) => (p.name || avCode(p.code)) + ' x ' + p.qty).join('; ')]
];
const cell = (v) => { const t = v == null ? '' : String(v); return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };

export function buildBoqCsv(wps) {
  const rows = [COLUMNS.map((c) => c[0])].concat(consolidateBoq(wps).map((r) => COLUMNS.map((c) => c[1](r))));
  return new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
}
