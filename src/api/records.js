/* Direct report/form access (Creator Widget SDK v2) for the WP Scope and Logistics modules.
   Forms: Work_Package_Scope, WP_Scope_Item, Shipment, Local_Transport_Trip, Logistics_Allocation, Vehicle_Rate.
   Static mode keeps records in memory so the screens can be tried locally. */
import { DATA_SOURCE } from '../config/constants.js';

export const REPORT = {
  Work_Package_Scope: 'All_Work_Package_Scopes', WP_Scope_Item: 'WP_Scope_Item_Report', Shipment: 'All_Shipments',
  Local_Transport_Trip: 'All_Local_Transport_Trips', Logistics_Allocation: 'All_Logistics_Allocations', Vehicle_Rate: 'All_Vehicle_Rates', Estimate: 'Estimate_Report', Payment_Terms: 'All_Payment_Terms'
};
let estimateId = '', userName = '';
export const setRecordsEstimate = (id, user) => { estimateId = String(id || ''); userName = user || ''; };
export const currentUser = () => userName;
export const currentEstimate = () => estimateId;

const mem = {};
let seq = 1;
const D = () => window.ZOHO.CREATOR.DATA;
const MAX = 1000;   // Creator accepts only 200, 500 or 1000 for max_records
const ok = (r) => { if (r && r.code !== undefined && r.code !== 3000) throw new Error((r.message || 'Creator error') + ' (' + r.code + ')'); return r; };
// Lookup values come back as {ID, display_value}; keep the ID.
const flat = (rec) => Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, v && typeof v === 'object' && !Array.isArray(v) && 'ID' in v ? v.ID : v]));

export function list(form, criteria, raw) {
  if (DATA_SOURCE === 'static') {
    const rows = mem[form] || [];
    const m = /^\((\w+) == "?([^"]*)"?\)$/.exec(criteria || '');
    return Promise.resolve(m ? rows.filter((r) => String(r[m[1]]) === m[2]) : rows.slice());
  }
  return D().getRecords({ report_name: REPORT[form], criteria, max_records: MAX })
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
    if (rows[0]) console.info('[cost-analysis] header list: ' + rows.length + ' estimates, Deals sample', rows[0].Deals, 'Quote_No_Books' in rows[0] ? '' : '(Quote_No_Books column missing in Estimate_Report)');
    const byDeal = new Map();
    rows.forEach((r) => {
      const d = dealOf(r.Deals); const q = String(r.Quote_No_Books || r.Quote_No || '').trim();   // Zoho Books estimate no. first (as on the versions)
      if (!d.key || !q) return;   // not valid: no CRM deal or no quote number
      const cur = byDeal.get(d.key);
      const better = !cur || (isTrue(r.Latest_version) && !isTrue(cur.r.Latest_version)) || (isTrue(r.Latest_version) === isTrue(cur.r.Latest_version) && Number(r.ID) > Number(cur.r.ID));
      if (better) byDeal.set(d.key, { r, d, q });
    });
    return [...byDeal.values()].map(({ r, d, q }) => {
      // ref - deal name - version
      const ref = String(r.Project_Reference || '').trim();
      const label = [ref, d.name && d.name !== ref ? d.name : '', String(r.Version || '').trim()].filter(Boolean).join(' - ') || q;
      return { value: String(r.ID), label };
    }).sort((a, b) => a.label.localeCompare(b.label));
  });
}

// ---- Terms & Conditions: Payment_Terms record of the Estimate (Terms_Lines subform), else the Developer Parameters template ----
// Template: Developer_Parameters → Payment_Terms_Input_Template (Section Name · Type · Party · Label · Description · Sort).
const TPL_REPORTS = ['Developer_parameters1'];   // Developer_Parameters report (2Point0concepts DS)
const full = (report, rec) => D().getRecordById({ report_name: report, id: rec.ID }).then((x) => ok(x).data || rec).catch(() => rec);
export function getTermsTemplate() {
  if (DATA_SOURCE === 'static') return Promise.resolve({ Payment_Terms_Introduction: 'These terms form part of the quotation.', payment_Terms_Notes: '', Payment_Terms_Input_Template: [
    { Name: 'General', Type_field: 'Paragraph', Description: 'Prices are valid for 30 days from the quotation date.', Sort: 1 },
    { Name: 'General', Type_field: 'Item', Label: 'Validity', Description: 'Quotation valid for 30 days.', Sort: 2 },
    { Name: 'General', Type_field: 'Linked', Label: 'Payment Terms', Description: '', Sort: 3 },
    { Name: 'Responsibilities', Type_field: 'Sub-heading', Description: 'Client scope', Sort: 1 },
    { Name: 'Responsibilities', Type_field: 'Item', Party: 'Client', Label: 'Power', Description: 'Power points at every device location.', Sort: 2 },
    { Name: 'Responsibilities', Type_field: 'Item', Party: '2point0', Label: 'Testing', Description: 'Testing and commissioning of the system.', Sort: 3 }] });
  const tryAt = (i) => (i >= TPL_REPORTS.length ? Promise.resolve(null)
    : D().getRecords({ report_name: TPL_REPORTS[i], field_config: 'all', max_records: MAX }).then((r) => { const rec = (ok(r).data || [])[0]; return rec ? full(TPL_REPORTS[i], rec) : null; })
      .catch((e) => { if (e && (e.code === 9280 || /no records/i.test(JSON.stringify(e)))) return null; console.warn('[cost-analysis] T&C template report ' + TPL_REPORTS[i], e); return tryAt(i + 1); }));
  return tryAt(0);
}
export function getEstimateTerms(estId) {
  if (DATA_SOURCE === 'static') return list('Payment_Terms', '(Estimate == ' + estId + ')', true).then((rows) => rows[0] || null);
  // field_config 'all' returns the Terms_Lines subform rows; 9280 (no Payment Terms record yet) → null → the template is used
  return D().getRecords({ report_name: REPORT.Payment_Terms, criteria: '(Estimate == ' + estId + ')', field_config: 'all', max_records: MAX })
    .then((r) => { const rec = (ok(r).data || [])[0]; return rec ? full(REPORT.Payment_Terms, rec) : null; })
    .catch((e) => { if (e && (e.code === 9280 || /no records/i.test(JSON.stringify(e)))) return null; throw e; });
}
