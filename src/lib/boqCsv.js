import { yearsText, avCode } from './format.js';
import { consolidateBoq } from './boq.js';

/* BOQ files (CSV), consolidated across AV packages like the BOQ panel:
   - Non-pricing: items, quantities and warranty only (no cost / price anywhere).
   - Pricing: the same items + Unit Price and Amount (selling price, as on the Quote PDF), then Subtotal, VAT and Grand Total
     computed the same way as the quote (Σ qty × unit price; VAT = subtotal × entity rate, 2 decimals).
   opts = { priced, currency, conv (base → display), taxRate, decimals, deal, version } */
const ITEM_COLUMNS = [
  ['Category', (r) => r.category], ['Type', (r) => r.type], ['Vendor', (r) => r.vendor], ['Brand', (r) => r.brand], ['SKU', (r) => r.sku],
  ['Model', (r) => r.model], ['Description', (r) => r.description], ['UoM', (r) => r.uom], ['Quantity', (r) => r.quantity]
];
const WARRANTY_COLUMNS = [
  ['Warranty', (r) => yearsText(r.warranty, '')], ['Extended Warranty', (r) => r.extendedText || yearsText(r.extendedWarranty, '')],
  ['Total Coverage', (r) => (r.extendedText ? 'Varies' : yearsText((Number(r.warranty) || 0) + (Number(r.extendedWarranty) || 0), ''))],
  ['AV Packages', (r) => r.packages.map((p) => (p.name || avCode(p.code)) + ' x ' + p.qty).join('; ')]
];
const cell = (v) => { const t = v == null ? '' : String(v); return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };

export function buildBoqCsv(wps, opts = {}) {
  const priced = !!opts.priced;
  const cur = opts.currency || '';
  const conv = typeof opts.conv === 'function' ? opts.conv : (v) => Number(v) || 0;
  const dec = Number.isInteger(opts.decimals) ? opts.decimals : 2;
  const fix = (v) => (Number(v) || 0).toFixed(dec);
  const lines = (wps.lines || []).map((l) => ({ ...l, unitPrice: conv(l.unitPrice) }));
  const items = consolidateBoq({ ...wps, lines });

  const columns = [['No.', (r, i) => i + 1], ...ITEM_COLUMNS,
    ...(priced ? [['Unit Price (' + cur + ')', (r) => fix(r.unitPrice)], ['Amount (' + cur + ')', (r) => fix(r.amount)]] : []),
    ...WARRANTY_COLUMNS];
  const width = columns.length;
  const pad = (label, value) => { const row = new Array(width).fill(''); row[0] = label; row[1] = value; return row; };

  const rows = [
    pad(priced ? 'Bill of Quantities - Pricing' : 'Bill of Quantities - Non-pricing', ''),
    pad('Deal', opts.deal || ''),
    pad('Version', opts.version || ''),
    ...(priced ? [pad('Currency', cur)] : []),
    pad('Date', new Date().toISOString().slice(0, 10)),
    new Array(width).fill(''),
    columns.map((c) => c[0]),
    ...items.map((r, i) => columns.map((c) => c[1](r, i)))
  ];

  const qtyCol = columns.findIndex((c) => c[0] === 'Quantity');
  const totalQty = items.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  if (priced) {
    const amtCol = columns.findIndex((c) => c[0].startsWith('Amount'));
    const subtotal = items.reduce((s, r) => s + r.amount, 0);
    const rate = Number(opts.taxRate) || 0;
    const tax = Math.round(subtotal * rate) / 100;
    const grand = Math.round((subtotal + tax) * 100) / 100;
    const total = (label, value, qty) => { const row = new Array(width).fill(''); row[amtCol - 1] = label; row[amtCol] = fix(value); if (qty != null) row[qtyCol] = qty; return row; };
    rows.push(new Array(width).fill(''), total('Subtotal', subtotal, totalQty), total('VAT (' + rate + '%)', tax), total('Grand Total', grand));
  } else {
    const row = new Array(width).fill(''); row[qtyCol - 1] = 'Total quantity'; row[qtyCol] = totalQty;
    rows.push(new Array(width).fill(''), row);
  }
  return new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
}
