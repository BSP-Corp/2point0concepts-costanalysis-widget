/* Quote History (Creator field Estimate.History_Notes, written by Widget.createupdateestimate).
   Stored format — one entry per save, newest first, readable as plain text in Creator:
     [07-Oct-2026 15:42:10] V.2 · New Version (from V.1) · Sara Haddad
     • Quantity · Framery One Compact: 3 → 4
     • Total price: SAR 61,560.00 → SAR 64,080.00
   The widget sends the "• …" lines; the function adds the header (time, version, action, user). */
import { lineDiff } from './changes.js';
import { yearsText } from './format.js';

const LABEL = {
  vendor: 'Vendor', category: 'Category', type: 'Type', brand: 'Brand', model: 'Model', sku: 'SKU', description: 'Item Description',
  uom: 'Unit of Measurement', division: 'Division', warranty: 'Warranty', extendedWarranty: 'Extended Warranty', quantity: 'Quantity', markup: 'Mark Up', unitCost: 'Unit Cost', unitPrice: 'Unit Price'
};
const MONEY = new Set(['unitCost', 'unitPrice']);
const n2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lineName = (l) => String(l.description || l.sku || 'Line').trim().slice(0, 80);
const blank = (v) => (v === '' || v == null ? '—' : v);

// History lines for one save. All amounts in the Estimate's base currency.
export function buildHistoryItems({ originals, edits, removed, drafts, oldTotal, newTotal, currency, wpName }) {
  const value = (f, v) => (MONEY.has(f) ? currency + ' ' + n2.format(Number(v) || 0) : f === 'markup' ? (Number(v) || 0) + '%' : f === 'extendedWarranty' ? yearsText(v, '0 Years') : blank(v));
  const items = [];
  (originals || []).forEach((o) => {
    if ((removed || []).includes(o.id)) {
      items.push({ kind: 'removed', item: lineName(o), text: 'Line removed · ' + lineName(o) });
      return;
    }
    const e = edits && edits[o.id];
    if (!e) return;
    lineDiff(o, e).forEach((d) => items.push({
      kind: 'changed', field: LABEL[d.field] || d.field, item: lineName(o), from: value(d.field, d.from), to: value(d.field, d.to),
      text: (LABEL[d.field] || d.field) + ' · ' + lineName(o) + ': ' + value(d.field, d.from) + ' → ' + value(d.field, d.to)
    }));
  });
  (drafts || []).forEach((l) => {
    const pkg = wpName && wpName(l.workPackageId);
    items.push({
      kind: 'added', item: lineName(l),
      text: 'Line added · ' + lineName(l) + (pkg ? ' (' + pkg + ')' : '') + ': ' + (Number(l.quantity) || 0) + ' × ' + value('unitPrice', l.unitPrice)
    });
  });
  if (Math.abs((Number(oldTotal) || 0) - (Number(newTotal) || 0)) >= 0.005) {
    items.push({ kind: 'total', field: 'Total price', from: value('unitPrice', oldTotal), to: value('unitPrice', newTotal), text: 'Total price: ' + value('unitPrice', oldTotal) + ' → ' + value('unitPrice', newTotal) });
  }
  return items;
}

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
function parseStamp(s) {
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s || '');
  return m ? new Date(+m[3], MONTHS[m[2].toLowerCase()], +m[1], +m[4], +m[5], +(m[6] || 0)) : null;
}

// Reads History_Notes text (any number of entries) into [{at, stamp, version, action, user, items[]}].
export function parseHistory(text, fallbackVersion) {
  const out = [];
  let cur = null;
  String(text || '').split(/\r?\n/).forEach((raw) => {
    const line = raw.trim();
    if (!line) return;
    const head = /^\[([^\]]+)\]\s*(.*)$/.exec(line);
    if (head) {
      const parts = head[2].split(' · ');
      cur = { stamp: head[1], at: parseStamp(head[1]), version: parts[0] || fallbackVersion || '', action: parts[1] || 'Updated', user: parts.slice(2).join(' · '), items: [] };
      out.push(cur);
    } else if (cur) {
      cur.items.push(line.replace(/^[•\-*]\s*/, ''));
    }
  });
  return out;
}

// Every version's notes merged into one timeline, newest first.
export function historyTimeline(versions) {
  const all = [];
  (versions || []).forEach((v) => parseHistory(v.history, v.label || 'V.' + v.version).forEach((e) => all.push({ ...e, versionId: v.id })));
  return all.sort((a, b) => (b.at ? b.at.getTime() : 0) - (a.at ? a.at.getTime() : 0));
}
