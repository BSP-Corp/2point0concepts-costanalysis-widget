/* Single data entry point. Components never know where data comes from.
   static  → returns the static contracts (no artificial delay = no lag)
   creator → ZOHO.CREATOR.DATA.invokeCustomApi on GetEstimate / GetWorkPackages — see docs/FUNCTIONS_2Point0concepts.md */
import { DATA_SOURCE, API, ROUTER_API, PROJECT_PAGE, HOME_PAGE, FROM_PROJECT_ACTION } from '../config/constants.js';
import { BUNDLE, WORK_PACKAGES, DEAL_STAGES } from '../data/staticCostAnalysis.js';
import { mockSkuOptions, mockVendors, mockVendorCheck, mockSkuSearch, mockProductFile } from '../data/mockSku.js';
import { mockLogisticsGet, mockLogisticsSave, mockLogisticsUpload } from '../data/mockLogistics.js';

const Core = window.Core;
const cache = new Map();   // one fetch per key per session: tab switches never refetch

export function clearCache() { cache.clear(); }   // after a save: next reads come fresh from Creator

function cached(key, loader) {
  if (!cache.has(key)) cache.set(key, loader().catch((e) => { cache.delete(key); throw e; }));
  return cache.get(key);
}

// Custom API response: {code:3000, result:{…}} or the map itself; result can be a JSON string.
function unwrap(r) {
  let o = (r && (r.result !== undefined ? r.result : r.data)) || r;
  if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { o = null; } }
  return o;
}

// Creator error → readable text with its code (e.g. 401 + 9390 = user not in the Custom API's user scope).
const HINTS = {
  9370: 'invalid public key',
  9380: 'Custom API is restricted to admins (set User Scope to All users)',
  9390: 'this user is not in the Custom API user scope',
  9470: 'user has not accepted the app invitation',
  9480: 'user does not belong to this organisation',
  9490: 'user is inactive',
  9400: 'HTTP method does not match the Custom API (GET/POST)',
  9430: 'the Deluge function failed (run it from the editor to see the error)'
};
function describeError(name, e) {
  let body = e && (e.responseText || e.response || e.data || e);
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (x) { /* plain text */ } }
  const code = body && (body.code || (body.error && body.error.code));
  const msg = (body && (body.message || body.description || (body.error && body.error.message))) || (typeof body === 'string' ? body : '');
  const status = e && (e.status || e.statusCode);
  const parts = [name + ' failed'];
  if (status) parts.push('HTTP ' + status);
  if (code) parts.push('code ' + code + (HINTS[code] ? ' (' + HINTS[code] + ')' : ''));
  if (msg) parts.push(msg);
  if (parts.length === 1) { try { parts.push(JSON.stringify(e)); } catch (x) { parts.push(String(e)); } }
  console.warn('[cost-analysis]', name, e);
  return parts.join(' · ');
}

// Environment the widget runs in: initParams.envUrlFragment is "/environment/development", "/environment/stage" or "" (production).
// Unknown → error (never guess: a wrong guess would read or write another environment's data).
let envPromise = null;
function creatorEnv() {
  if (!envPromise) {
    const U = window.ZOHO && window.ZOHO.CREATOR && window.ZOHO.CREATOR.UTIL;
    envPromise = (U && U.getInitParams ? U.getInitParams() : Promise.reject(new Error('no SDK')))
      .then((p) => {
        if (!p || typeof p.envUrlFragment !== 'string') throw new Error('no envUrlFragment');
        const f = p.envUrlFragment.toLowerCase();
        return f.includes('development') ? 'development' : f.includes('stage') ? 'stage' : 'production';
      })
      .catch((e) => { envPromise = null; console.warn('[cost-analysis] environment', e); throw new Error('Could not detect the Creator environment (development / stage / production). Please reload the page.'); });
  }
  return envPromise;
}

function live(apiKey, data) {
  return creatorEnv().then((env) => liveIn(env, apiKey, data));
}

function liveIn(env, apiKey, data) {
  const api = API[apiKey];
  // Every call goes to Widget.cost_analysis_api through the Custom API of its own method; "fn" picks the function.
  const value = JSON.stringify({ fn: api.route, data });
  const routerName = ROUTER_API.names[env][api.method];
  const cfg = { api_name: routerName, http_method: api.method };
  // GET/DELETE → query_params as a ready query STRING: the SDK appends it verbatim after "?"
  // (an object becomes "?[object Object]" → the function receives no quo_data). POST/PUT → payload object.
  if (api.method === 'GET' || api.method === 'DELETE') cfg.query_params = ROUTER_API.param + '=' + encodeURIComponent(value);
  else cfg.payload = { [ROUTER_API.param]: value };
  if (ROUTER_API.publicKey) cfg.public_key = ROUTER_API.publicKey;
  // Full technical trace for developers (console); the UI only ever shows a plain message.
  const trace = (label, extra) => {
    try {
      console.groupCollapsed('[cost-analysis] ' + label + ' · ' + api.name + ' (' + (api.fn || '?') + ')');
      console.log('function:', api.fn, '| env:', env, '| custom API:', routerName, '| method:', api.method, '| fn:', api.route, '| action:', (data && (data.action || (data.estimate && data.estimate.action))) || '-');
      console.log('request:', cfg);
      console.log('payload:', data);
      Object.keys(extra).forEach((k) => console.log(k + ':', extra[k]));
      console.groupEnd();
    } catch (x) { /* logging must never break the call */ }
  };
  return window.ZOHO.CREATOR.DATA.invokeCustomApi(cfg)
    .catch((e) => { trace('request failed', { error: e }); const err = new Error(describeError(routerName + ' → ' + api.fn, e)); err.code = 'HTTP'; throw err; })
    .then((r) => {
      const o = unwrap(r);
      if (!o || o.status !== 'success') {
        trace('error response', { response: r });
        if (o && o.status === 'error') {
          const raw = String(o.message || '');
          // Raw Deluge errors ("Error at line : 0, Invalid Connection") are never shown to users as-is.
          const plain = /invalid connection/i.test(raw) ? 'Could not reach Zoho CRM right now. Please try again in a moment; if it keeps happening, contact your admin (CRM connection).'
            : /^Error at line/i.test(raw) ? 'Something went wrong while processing this request. Please try again; if it keeps happening, contact your admin.' : '';
          const err = new Error(plain || (api.fn + ': ' + (o.code ? o.code + ' · ' : '') + (raw || 'error')));
          err.code = o.code || 'ERROR';            // e.g. NOT_FOUND — lets the UI pick a user-friendly message
          err.response = r;
          throw err;
        }
        throw new Error(describeError(routerName + ' → ' + api.fn, r));
      }
      if (api === API.saveVersion) trace('success', { response: r });
      return o;
    });
}

export function getCostAnalysis(params) {
  return cached('bundle:' + params.quo_id, () => (DATA_SOURCE === 'static'
    ? Promise.resolve({ ...BUNDLE, costing: { ...BUNDLE.costing, quotes: BUNDLE.costing.quotes.map((q) => ({ ...q })),   // fresh object per read, like Creator
      ...(BUNDLE.costing.versions.some((v) => String(v.id) === String(params.quo_id)) ? { currentVersionId: String(params.quo_id) } : {}) } })   // opened on that version
    : live('bundle', { ID: params.quo_id })));
}

// versionId = the Estimate ID of the selected version (each version is its own Estimate record).
export function getWorkPackages(versionId) {
  return cached('wps:' + versionId, () => (DATA_SOURCE === 'static'
    ? Promise.resolve(WORK_PACKAGES)
    : live('workPackages', { ID: versionId })));
}

// Pipeline stage options = the CRM Deals "Stage" picklist, read live by Widget.deal_stage (cached for the session).
export function getDealStages(estimateId) {
  return cached('stages:' + estimateId, () => (DATA_SOURCE === 'static'
    ? Promise.resolve({ status: 'success', stages: DEAL_STAGES })
    : live('dealStage', { ID: estimateId, action: 'list' })));
}

// Cascading product options for one Category/Type/Brand/Model selection (IDs or names). Cached per selection,
// so moving back and forth between filters does not call Creator again.
// Items are listed per country (Product.Country1): the opened quote's country is sent with every SKU request.
let skuCountry = '';
export function setSkuCountry(id) { skuCountry = String(id || ''); }

export function getSkuOptions(sel) {
  const q = { category_id: String(sel.category_id || ''), type_id: String(sel.type_id || ''), brand_id: String(sel.brand_id || ''), model: String(sel.model || ''), vendor_id: String(sel.vendor_id || ''), country_id: skuCountry };
  return cached('sku:' + JSON.stringify(q), () => (DATA_SOURCE === 'static'
    ? new Promise((res) => setTimeout(() => res(mockSkuOptions(q)), 120))
    : live('skuOptions', q)));
}

// 2PO-I110: the hardware list for the Model column without picking a category (list "search"): empty text = every item,
// typed text = model number / SKU / description; 100 items per page (page 1, 2, … as the list is scrolled).
export function searchSkus(text, page) {
  const q = { list: 'search', search: String(text || '').trim(), page: String(page || 1), country_id: skuCountry };
  return cached('skusearch:' + JSON.stringify(q), () => (DATA_SOURCE === 'static'
    ? new Promise((res) => setTimeout(() => res(mockSkuSearch(q)), 150))
    : live('skuOptions', q)));
}

// An item's Spec Sheet / Certifications file (hardware list) → { name, content (base64) }. Never cached (files can be large).
export function getProductFile(productId, field) {
  const q = { list: 'file', product_id: String(productId || ''), field: String(field || '') };
  return DATA_SOURCE === 'static'
    ? new Promise((res) => setTimeout(() => res(mockProductFile(q)), 150))
    : live('skuOptions', q);
}

// Right after a vendor is picked: does it have a Zoho Books ID for the quote's organization? (list "vendor_check", never cached)
export function checkVendorBooks(vendorId) {
  const q = { list: 'vendor_check', vendor_id: String(vendorId || ''), country_id: skuCountry };
  return DATA_SOURCE === 'static'
    ? new Promise((res) => setTimeout(() => res(mockVendorCheck(q)), 120))
    : live('skuOptions', q);
}

// Vendor master, one page at a time (same Custom API, list "vendors"): 200 per page, searched by name on the server.
export function getVendors(search, page, cursor) {
  // cursor: where the server resumes scanning the Vendor master (its next_cursor of the previous page); keeps every page cheap, however many vendors there are.
  const q = { list: 'vendors', search: String(search || '').trim(), page: String(page || 1), country_id: skuCountry };
  if (cursor != null) q.cursor = String(cursor);   // vendors with products for the quote's country
  return cached('vendors:' + JSON.stringify(q), () => (DATA_SOURCE === 'static'
    ? new Promise((res) => setTimeout(() => res(mockVendors(q)), 150))
    : live('skuOptions', q)));
}

// BOQ sync for one Estimate (Custom API Widget_Sync_BOQ → Widget.sync_boq). Never cached.
export function syncBoq(estimateId) {
  if (DATA_SOURCE === 'static') return Promise.resolve({ status: 'success', estimate_id: String(estimateId), created: 0, updated: 0, deleted: 0 });
  return live('syncBoq', { estimate_id: String(estimateId) });
}

// ---- Logistics tab (Widget.logistics through the router; never cached: rates and shipments change from other screens) ----
export function getLogistics(estimateId, lines) {
  if (DATA_SOURCE === 'static') return mockLogisticsGet(lines);
  const q = { action: 'get', estimate_id: String(estimateId) };
  // Documents + customs % come from Widget.logistics_docs. If it is not set up yet, the tab still works without them.
  const docs = live('logisticsDocs', q).then((r) => ({ ...r, docsReady: true }), (e) => { console.warn('[cost-analysis] logistics documents not available', e); return { docsReady: false, customs: {}, documents: [] }; });
  return Promise.all([live('logistics', q), docs]).then(([main, d]) => ({ ...main, customs: d.customs || {}, documents: d.documents || [], docsReady: d.docsReady }));
}
const DOC_ACTIONS = ['save_line_customs', 'doc_add', 'doc_delete'];
// action: save_shipment | save_line_customs | save_rates | transport_save | transport_delete | fee_save | fee_delete | doc_add | doc_delete
export function saveLogistics(estimateId, action, body) {
  const q = { ...body, action, estimate_id: String(estimateId) };
  return DATA_SOURCE === 'static' ? mockLogisticsSave(q) : live(DOC_ACTIONS.includes(action) ? 'logisticsDocsSave' : 'logisticsSave', q);
}
// File of a shipment (forwarder quote) or of a Logistics_Document → { name, content: base64 }
export function getLogisticsFile(estimateId, kind, id) {
  const q = { action: 'file', kind, id: String(id), estimate_id: String(estimateId) };
  return DATA_SOURCE === 'static' ? Promise.resolve({ status: 'error', message: 'No files in the sample data' }) : live(kind === 'document' ? 'logisticsDocs' : 'logistics', q);
}
// Puts a file into an upload-file field of a record (Widget SDK v2 FILE API; app and environment are filled in by the SDK).
export function uploadLogisticsFile(report, id, field, file) {
  if (DATA_SOURCE === 'static') return mockLogisticsUpload(String(id), file);
  const F = window.ZOHO && window.ZOHO.CREATOR && window.ZOHO.CREATOR.FILE;
  if (!F || !F.uploadFile) return Promise.reject(new Error('File upload is not available in this Creator page'));
  return F.uploadFile({ report_name: report, id: String(id), field_name: field, file }).then((r) => {
    if (r && r.code !== undefined && r.code !== 3000) throw new Error((r.message || 'Upload failed') + ' (' + r.code + ')');
    return r;
  });
}

// Version control: {"estimate":{…}} → Widget.createupdateestimate. Never cached.
export function saveVersion(payload) {
  if (DATA_SOURCE === 'static') {
    const e = payload.estimate;
    console.log('[cost-analysis] static saveVersion payload', payload);
    if (e.action === 'country') {   // sample data: the quote's country and base currency follow the choice (as Widget.createupdateestimate does)
      const c = (BUNDLE.context.countries || []).find((x) => String(x.id) === String(e.country_id));
      if (c) Object.assign(BUNDLE.context, { estimateCountryId: c.id, countryId: c.id, currency: c.currency, entity: c.currency === 'SAR' ? 'SAUDI' : 'UAE', entityName: c.name.toUpperCase(), tax: c.currency === 'SAR' ? { rate: 15, name: 'VAT 15%' } : { rate: 5, name: 'VAT 5%' }, fx: { ...BUNDLE.context.fx, base: c.currency } });
    }
    if (e.action === 'status') {   // sample data keeps the new status and applies the same rules as Creator
      const qs = BUNDLE.costing.quotes || [];
      const target = qs.find((q) => String(q.versionId) === String(e.estimate_id));
      const final = (x) => /accept|approv|declin|reject/i.test(String(x || ''));
      const err = (code, message) => Promise.reject(Object.assign(new Error(message), { code }));
      if (target && final(target.status)) return err('LOCKED', 'locked');
      if (final(e.status) && qs.some((q) => q !== target && /accept|approv/i.test(q.status))) return err('ALREADY_APPROVED', 'already approved');
      if (target) { target.status = e.status; target.statusUpdatedAt = new Date().toISOString(); }
      if (target && /accept|approv/i.test(e.status)) e.project_id = target.projectId || '4100000000001001';   // sample Project
    }
    return new Promise((res) => setTimeout(() => res({
      status: 'success', action: e.action,
      estimate_id: e.action === 'update' || e.action === 'status' || e.action === 'country' ? e.estimate_id : 'NEW_' + Date.now(),
      version: e.action === 'create' ? e.next_version_hint : e.action === 'duplicate' ? 'V.1' : e.version_hint,
      quote_no: e.action === 'duplicate' ? 'QT-26-0099' : '',
      deal_id: e.duplicate ? e.duplicate.deal_id : '',
      project_id: e.project_id || ''
    }), 700));
  }
  return live('saveVersion', payload);
}

// CRM Deals for the Duplicate popup (existing Widget.deal_stage, action "deals"; search by Deal name, 25 per call).
export function getDeals(estimateId, search) {
  if (DATA_SOURCE === 'static') {
    const q = String(search || '').trim().toLowerCase();
    return new Promise((res) => setTimeout(() => res({ status: 'success', deals: STATIC_DEALS.filter((d) => !q || d.name.toLowerCase().startsWith(q)) }), 250));
  }
  return live('dealStage', { ID: estimateId, action: 'deals', search: String(search || '') });
}
const STATIC_DEALS = [
  { id: '5725767000001234567', name: 'AV_Bayut_KSA_SoundPod', account: 'Bayut Saudi Arabia', stage: 'Proposal/Price Quote' },
  { id: '5725767000001234568', name: 'Doctor Arun Kumar Clinic AV', account: 'Arun Kumar Clinic', stage: 'Qualification' },
  { id: '5725767000001234569', name: 'Kishore HQ Meeting Rooms', account: 'Kishore Holdings', stage: 'Needs Analysis' }
];

// Writes the stage to the CRM deal (connection crm) and Estimate.Deal_Stage; never cached.
export function updateDealStage(estimateId, stage) {
  return DATA_SOURCE === 'static'
    ? new Promise((res) => setTimeout(() => res({ status: 'success', stage }), 700))
    : live('dealStage', { ID: estimateId, action: 'update', stage });
}

// Page Cost_Analysis_Page(string quo_id), opened from Deluge:
//   openUrl("#Page:Cost_Analysis_Page?quo_id=" + input.ID, "same window");
// UTIL.getQueryParams() returns the parent page's query params as strings (IDs exceed Number.MAX_SAFE_INTEGER: never coerce).
// The timeout only applies if the SDK never answers; a normal load resolves as soon as the params arrive.
// After a duplicate, the widget reloads on the new quotation (one-time override of quo_id).
const OPEN_KEY = 'cost-analysis:open';
const ACTION_KEY = 'cost-analysis:act_ion';   // page act_ion, kept across the reload after a duplicate
export function openEstimateAfterReload(estimateId) {
  try { sessionStorage.setItem(OPEN_KEY, String(estimateId)); } catch (err) { /* storage blocked: stays on the current quote */ }
}
function takeOpenOverride() {
  try { const id = sessionStorage.getItem(OPEN_KEY) || ''; sessionStorage.removeItem(OPEN_KEY); return id; } catch (err) { return ''; }
}
function savedAction() {
  try { return sessionStorage.getItem(ACTION_KEY) || ''; } catch (err) { return ''; }
}
export function readParams() {
  const override = takeOpenOverride();
  if (override && DATA_SOURCE !== 'static') return Promise.resolve({ quo_id: override, act_ion: savedAction() });
  if (DATA_SOURCE === 'static') return Promise.resolve({ quo_id: override, act_ion: '' });
  return Core.resolveParams(4000).then((p) => {
    const id = String(p.quo_id || p.ID || p.id || '');
    if (!id) throw new Error('Open this page from an Estimate (page parameter quo_id is missing).');
    const action = String(p.act_ion || '');
    try { sessionStorage.setItem(ACTION_KEY, action); } catch (err) { /* storage blocked */ }
    return { quo_id: id, act_ion: action };
  });
}

// Project ID from act_ion = "project_<ID>" ('' when the page was not opened from the Project Widget).
export function projectFromAction(action) {
  const a = String(action || '');
  return a.indexOf(FROM_PROJECT_ACTION) === 0 && /^\d+$/.test(a.slice(FROM_PROJECT_ACTION.length)) ? a.slice(FROM_PROJECT_ACTION.length) : '';
}

// Parent page navigation (same window). navigateParentUrl(string) is the form confirmed in production (core.js).
function navigateParent(url) {
  const U = window.ZOHO && window.ZOHO.CREATOR && window.ZOHO.CREATOR.UTIL;
  if (U && U.navigateParentUrl) U.navigateParentUrl(url);
  else if (U && U.navigateParentURL) U.navigateParentURL({ action: 'open', url: url, window: 'same' });
  else console.info('[cost-analysis] navigate', url);   // outside Creator (local preview)
}
// The project in the Project Widget: Back (opened from a project) and View Project (approved version).
export function backToProject(projectId) {
  if (!/^\d+$/.test(String(projectId || ''))) return;
  navigateParent('#Page:' + PROJECT_PAGE + '?project_id=' + projectId);
}
// The CRM deal in Zoho CRM, in a new tab (the Creator page stays open).
export function openCrmDeal(crmDealId) {
  if (!/^\d+$/.test(String(crmDealId || ''))) return;
  const url = 'https://crm.zoho.com/crm/EntityInfo.do?module=Potentials&id=' + crmDealId;
  const U = window.ZOHO && window.ZOHO.CREATOR && window.ZOHO.CREATOR.UTIL;
  if (U && U.navigateParentURL) U.navigateParentURL({ action: 'open', url: url, window: 'new' });
  else window.open(url, '_blank', 'noopener');
}
// Home: Project Search Dashboard of the Project Widget.
export function goHome() {
  navigateParent('#Page:' + HOME_PAGE);
}

// Terms & Conditions (Custom API Widget_Terms → Widget.terms): every Terms_Lines / template field, independent of report columns. Never cached.
export function getTerms(estimateId, action) {
  if (DATA_SOURCE === 'static') return import('./records.js').then((m) => m.getTermsTemplate()).then((t) => ({ status: 'success', source: 'template', id: '', notes: t.payment_Terms_Notes, intro: t.Payment_Terms_Introduction, rows: t.Payment_Terms_Input_Template }));
  return live('terms', { ID: String(estimateId), action: action || 'get' });
}
export function saveTerms(estimateId, body) {
  if (DATA_SOURCE === 'static') return Promise.resolve({ status: 'success', id: 'S1' });
  return live('terms', { ID: String(estimateId), action: 'save', ...body });
}
