/* Static-mode logistics (local tests only): the rates of the design and one shipment per vendor of the sample lines.
   Keeps saves in memory, shaped like Widget.logistics answers. */
const RATES = () => ({
  freight: [{ mode: 'Air', rate: 18 }, { mode: 'Sea', rate: 4.5 }, { mode: 'Courier', rate: 30 }],
  fees: [
    { fee: 'MOFA', air: 302, sea: 302, fz: 0, sort: 1 }, { fee: 'Bill of Entry', air: 350, sea: 350, fz: 0, sort: 2 },
    { fee: 'Customs & docs', air: 0, sea: 400, fz: 0, sort: 3 }, { fee: 'Handling origin', air: 0, sea: 400, fz: 0, sort: 4 },
    { fee: 'Clearance fee', air: 0, sea: 300, fz: 0, sort: 5 }, { fee: 'Handling dest.', air: 0, sea: 100, fz: 0, sort: 6 },
    { fee: 'Free zone exit docs', air: 0, sea: 0, fz: 250, sort: 7 }
  ],
  zones: [
    { zone: 'Zone 1', cities: 'Dubai', rate: 250 }, { zone: 'Zone 2', cities: 'Sharjah, Ajman', rate: 350 },
    { zone: 'Zone 3', cities: 'Abu Dhabi, Jebel Ali', rate: 500 }, { zone: 'Zone 4', cities: 'RAK, Fujairah, Al Ain, Umm Al Quwain', rate: 1200 },
    { zone: 'Fork lift', cities: 'Per use', rate: 300 }
  ],
  other: [
    { setting: 'LED weight', value: 45 }, { setting: 'Air volumetric', value: 6000 }, { setting: 'Courier volumetric', value: 5000 },
    { setting: 'Sea kg per CBM', value: 1000 }, { setting: 'Default margin', value: 40 }
  ]
});

let db = null;
let seq = 1000;
function init(lines) {
  const byVendor = new Map();
  (lines || []).forEach((l) => { const v = l.ids && l.ids.vendor; if (v && !byVendor.has(v)) byVendor.set(v, { name: l.vendor, lines: [] }); if (v) byVendor.get(v).lines.push(l.id); });
  const presets = [
    { origin: 'Helsinki, FI', sourcing: 'Import', mode: 'Sea', led_sqm: '', weight_kg: '640', cbm: '4.2', forwarder_id: 'F1', forwarder: 'DHL', quote_amount: '' },
    { origin: 'Al Quoz, Dubai', sourcing: 'EXW', mode: 'We collect', weight_kg: '', cbm: '' }
  ];
  db = {
    deal: { id: 'LOG1', ...RATES() },
    master: { id: 'DP1', ...RATES(), updated_on: '18 Nov 2026', updated_by: 'Jenna' },
    shipments: [...byVendor.entries()].map(([vid, v], i) => ({ id: 'S' + (i + 1), no: 'SH-0' + (i + 1), vendor_id: vid, vendor: v.name, vendor_origin: '', lines: v.lines, quote_file: '', ...(presets[i] || {}) })),
    customs: {},
    transport: [],
    fees: [],
    documents: [{ id: 'D1', shipment_id: 'S1', type: 'Packing list', from: 'Framery', amount: '', date: '5 Dec 2026', status: 'Filed', file: '1702283749123_Framery packing list.pdf' }],
    forwarders: [{ id: 'F1', name: 'DHL' }, { id: 'F2', name: 'Aramex' }, { id: 'F3', name: 'Kuehne+Nagel' }],
    warehouses: ['2.0 warehouse · Al Quoz'],
    site: 'Site · Bayut HQ, Dubai'
  };
  rebuildFees();
}
// Like Logistics.Create_Shipment_Fees + Update_Estimate_Fees: summary per fee name from the shipments' modes.
function rebuildFees() {
  const keepOneOff = db.fees.filter((f) => f.oneoff);
  const sum = new Map();
  db.shipments.forEach((s) => {
    const fz = /free zone/i.test(s.sourcing || '');
    const freight = ['Air', 'Sea', 'Courier', 'Road (GCC)'].includes(s.mode);
    if (!freight && !fz) return;
    db.deal.fees.forEach((f) => {
      let rate = 0; let applies = '';
      if (freight) { rate = s.mode === 'Air' || s.mode === 'Courier' ? f.air : f.sea; applies = s.mode + ' shipments'; }
      if (fz && f.fz > 0) { rate = f.fz; applies = 'Free zone pickups'; }
      if (!(rate > 0)) return;
      const cur = sum.get(f.fee) || { fee: f.fee, total: 0, qty: 0, applies: [], sort: f.sort };
      cur.total += rate; cur.qty += 1; if (!cur.applies.includes(applies)) cur.applies.push(applies);
      sum.set(f.fee, cur);
    });
  });
  db.fees = [...sum.values()].map((f, i) => ({ id: 'FE' + i, fee: f.fee, applies: f.applies.join(' · '), rate: f.total / f.qty, qty: f.qty, oneoff: false, sort: f.sort })).concat(keepOneOff);
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const later = (v) => new Promise((res) => setTimeout(() => res(v), 120));

export function mockLogisticsGet(lines) {
  if (!db) init(lines);
  return later({ status: 'success', ...clone(db), docsReady: true });
}
export function mockLogisticsSave(q) {
  const ok = (extra) => later({ status: 'success', ...extra });
  if (q.action === 'save_shipment') { const s = db.shipments.find((x) => x.id === q.shipment_id); if (s) Object.assign(s, q.fields || {}); rebuildFees(); return ok({}); }
  if (q.action === 'save_line_customs') { if (q.percent === '' || q.percent == null) delete db.customs[q.line_id]; else db.customs[q.line_id] = q.percent; return ok({}); }
  if (q.action === 'save_rates') { if (q.scope === 'master') Object.assign(db.master, clone(q.rates)); else { Object.assign(db.deal, clone(q.rates)); rebuildFees(); } return ok({}); }
  if (q.action === 'transport_save') {
    const r = q.row; if (r.id) Object.assign(db.transport.find((t) => t.id === r.id) || {}, r); else { r.id = 'T' + (seq++); db.transport.push(clone(r)); }
    return ok({ id: r.id });
  }
  if (q.action === 'transport_delete') { db.transport = db.transport.filter((t) => t.id !== q.id); return ok({}); }
  if (q.action === 'fee_save') {
    const r = q.row; if (r.id) Object.assign(db.fees.find((f) => f.id === r.id) || {}, { qty: r.qty }, r.oneoff ? { fee: r.fee, rate: r.rate } : {});
    else { r.id = 'FO' + (seq++); db.fees.push({ ...clone(r), applies: 'This deal', oneoff: true }); }
    return ok({ id: r.id });
  }
  if (q.action === 'fee_delete') { db.fees = db.fees.filter((f) => f.id !== q.id); return ok({}); }
  if (q.action === 'doc_add') { const id = 'D' + (seq++); db.documents.unshift({ id, ...q.row, date: '15 Dec 2026', status: q.row.amount ? 'Received' : 'Filed', file: '' }); return ok({ id, report: 'All_Logistics_Documents', field: 'File_field' }); }
  if (q.action === 'doc_delete') { db.documents = db.documents.filter((d) => d.id !== q.id); return ok({}); }
  return later({ status: 'error', message: 'Unknown action' });
}
export function mockLogisticsUpload(id, file) {
  const d = db && db.documents.find((x) => x.id === id); if (d) d.file = '1700000000000_' + file.name;
  const s = db && db.shipments.find((x) => x.id === id); if (s) s.quote_file = '1700000000000_' + file.name;
  return later({ code: 3000 });
}
