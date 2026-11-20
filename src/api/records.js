/* Direct report/form access (Creator Widget SDK v2) for the WP Scope and Logistics modules.
   Forms: Work_Package_Scope, WP_Scope_Item, Shipment, Local_Transport_Trip, Logistics_Allocation, Vehicle_Rate.
   Static mode keeps records in memory so the screens can be tried locally. */
import { DATA_SOURCE } from '../config/constants.js';

export const REPORT = {
  Work_Package_Scope: 'All_Work_Package_Scopes', WP_Scope_Item: 'WP_Scope_Item_Report', Shipment: 'All_Shipments',
  Local_Transport_Trip: 'All_Local_Transport_Trips', Logistics_Allocation: 'All_Logistics_Allocations', Vehicle_Rate: 'All_Vehicle_Rates', Estimate: 'Estimate_Report'
};
let estimateId = '', userName = '';
export const setRecordsEstimate = (id, user) => { estimateId = String(id || ''); userName = user || ''; };
export const currentUser = () => userName;
export const currentEstimate = () => estimateId;

const mem = {};
let seq = 1;
const D = () => window.ZOHO.CREATOR.DATA;
const ok = (r) => { if (r && r.code !== undefined && r.code !== 3000) throw new Error((r.message || 'Creator error') + ' (' + r.code + ')'); return r; };
// Lookup values come back as {ID, display_value}; keep the ID.
const flat = (rec) => Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, v && typeof v === 'object' && !Array.isArray(v) && 'ID' in v ? v.ID : v]));

export function list(form, criteria, raw) {
  if (DATA_SOURCE === 'static') {
    const rows = mem[form] || [];
    const m = /^\((\w+) == "?([^"]*)"?\)$/.exec(criteria || '');
    return Promise.resolve(m ? rows.filter((r) => String(r[m[1]]) === m[2]) : rows.slice());
  }
  return D().getRecords({ report_name: REPORT[form], criteria, max_records: 1000 })
    .then((r) => (raw ? ok(r).data : ok(r).data.map(flat)))
    .catch((e) => { if (e && (e.code === 9280 || /no records/i.test(JSON.stringify(e)))) return []; throw e; });   // 9280 = no records
}
export function add(form, data) {
  if (DATA_SOURCE === 'static') { const r = { ...data, ID: String(seq++) }; (mem[form] = mem[form] || []).push(r); return Promise.resolve(r); }
  return D().addRecords({ form_name: form, payload: { data } }).then((r) => ({ ...data, ID: String(ok(r).data.ID) }));
}
export function update(form, id, data) {
  if (DATA_SOURCE === 'static') { const r = (mem[form] || []).find((x) => x.ID === id); Object.assign(r || {}, data); return Promise.resolve(r); }
  return D().updateRecordById({ report_name: REPORT[form], id, payload: { data } }).then(ok);
}
export function remove(form, id) {
  if (DATA_SOURCE === 'static') { mem[form] = (mem[form] || []).filter((x) => x.ID !== id); return Promise.resolve(); }
  return D().deleteRecordById({ report_name: REPORT[form], id }).then(ok);
}

// Cost analyses for the header picker: only valid ones (a CRM deal and a quote number), one per deal —
// its latest version (Latest_version; Estimate_Report already shows only latest versions), else its newest Estimate.
// Deals is a Zoho CRM picklist (deal_crm): depending on the API it comes back as text, {display_value}, {zc_display_value}
// or {potential_name / Deal_Name / name, id}, so every shape is read.
const disp = (v) => (v && typeof v === 'object' ? v.display_value || v.zc_display_value || '' : v || '');
const dealOf = (v) => {
  if (Array.isArray(v)) v = v[0];
  if (!v) return { key: '', name: '' };
  if (typeof v !== 'object') { const t = String(v).trim(); return { key: t, name: /^\d{6,}$/.test(t) ? '' : t }; }
  const name = String(v.display_value || v.zc_display_value || v.potential_name || v.Deal_Name || v.name || '').trim();
  return { key: String(v.ID || v.id || name).trim(), name };
};
const isTrue = (v) => v === true || /^(true|yes|1)$/i.test(String(v || ''));
export function listCostAnalyses() {
  if (DATA_SOURCE === 'static') return Promise.resolve([]);
  return list('Estimate', '', true).then((rows) => {
    if (rows[0]) console.info('[cost-analysis] header list: ' + rows.length + ' estimates, Deals sample', rows[0].Deals);
    const byDeal = new Map();
    rows.forEach((r) => {
      const d = dealOf(r.Deals); const q = String(r.Quote_No || '').trim();
      if (!d.key || !q) return;   // not valid: no CRM deal or no quote number
      const cur = byDeal.get(d.key);
      const better = !cur || (isTrue(r.Latest_version) && !isTrue(cur.r.Latest_version)) || (isTrue(r.Latest_version) === isTrue(cur.r.Latest_version) && Number(r.ID) > Number(cur.r.ID));
      if (better) byDeal.set(d.key, { r, d, q });
    });
    return [...byDeal.values()].map(({ r, d, q }) => {
      const name = d.name || String(r.Project_Reference || '').trim() || disp(r.Customer_Name) || disp(r.Accounts) || 'Deal';
      const acc = disp(r.Accounts);
      return { value: String(r.ID), label: name + ' · ' + q + (acc && acc !== name ? ' · ' + acc : '') };
    }).sort((a, b) => a.label.localeCompare(b.label));
  });
}
