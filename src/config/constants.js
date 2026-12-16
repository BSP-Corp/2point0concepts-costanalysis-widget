/* Business constants shared by every component. Taken from the client sample (2point0-ops prototype). */


// CRM deal stages (Zoho CRM Deals picklist), sample colours one step brighter (same meaning per stage).
export const CRM_STAGES = [
  { key: 'Needs Analysis', bar: '#8cc152', soft: '#eef7dc', text: '#4b7a1c' },
  { key: 'Value Proposition', bar: '#f2b896', soft: '#fdeee5', text: '#a8552a' },
  { key: 'Quote Request', bar: '#e3a4ef', soft: '#f9ebfc', text: '#8e3aa3' },
  { key: 'Quote Submitted', bar: '#a9cdef', soft: '#eaf3fc', text: '#2f6aa8' },
  { key: 'In Discussion', bar: '#a8ddd2', soft: '#e9f7f4', text: '#2d7a6a' },
  { key: 'Likely to Win', bar: '#a9dcaa', soft: '#ebf7eb', text: '#2f7a33' },
  { key: 'Contract Negotiation', bar: '#b4b4f2', soft: '#eeeefd', text: '#4b4bb0' },
  { key: 'Inactive', bar: '#f6d79a', soft: '#fdf5e3', text: '#8a5d14' },
  { key: 'Closed Won', bar: '#a3d9c0', soft: '#e8f6ef', text: '#23795a' },
  { key: 'Closed Lost', bar: '#f0a8b0', soft: '#fdecee', text: '#a8323f' }
];

// CRM stage names that differ from the bar above (compared lower-case). Unknown stages show as-is, with no step highlighted.
export const STAGE_ALIASES = {
  'qualification': 'Needs Analysis',
  'id. decision makers': 'Value Proposition',
  'perception analysis': 'Value Proposition',
  'proposal/price quote': 'Quote Submitted',
  'negotiation/review': 'Contract Negotiation',
  'closed-lost to competition': 'Closed Lost',
  'closed lost to competition': 'Closed Lost'
};

// Margin guidance = profit / selling price (client sample). Upper bound exclusive.
export const MARGIN_BANDS = [
  { key: 'poor', max: 30, label: 'Below 30%', name: 'Poor', text: 'Immediate pricing or cost adjustment is needed.' },
  { key: 'barely', max: 40, label: '30–40%', name: 'Barely there', text: 'Margin is minimal; review pricing and costs.' },
  { key: 'good', max: 50, label: '40–50%', name: 'Good', text: 'Healthy margin with room for improvement.' },
  { key: 'elite', max: Infinity, label: 'Above 50%', name: 'Elite', text: 'Excellent margin with robust pricing versus costs.' }
];

// Quote status options: costing.quoteStatuses from Creator (Status form, Modules = Quotation) when sent,
// else the statuses found on the quotes themselves. No hard-coded list: names must match Creator.

// Milestone row accents, cycled.
export const MILESTONE_ACCENTS = ['#4f82e8', '#8a5ce8', '#d9912a', '#3fa874', '#e0485a', '#2f9db8'];

// The Project Widget opens this page with act_ion = "project_<Project ID>"; only then the top bar shows a Back button
// that returns to that project: #Page:Project_Widget?project_id=<Project ID>.
export const PROJECT_PAGE = 'Project_Widget';
// Home page of the Project Widget (Project Search Dashboard): the top bar's Home button.
export const HOME_PAGE = 'Home';
export const FROM_PROJECT_ACTION = 'project_';

// Data source: 'static' (v0.1, no Creator call) | 'creator' (Custom APIs, see docs/FUNCTIONS.md).
export const DATA_SOURCE = 'creator';
// Creator Custom APIs (Microservices). GET, OAuth2, user scope All users, ONE query param `quo_data` = JSON {"ID":"<Estimate ID>"}.
// Response is wrapped by Creator: {code:3000, result:{status, …}} — unwrapped in api/source.js.
// publicKey stays '' with OAuth2 (the widget calls as the logged-in Creator user; no key in the bundle).
// ONE Creator function for the whole widget, Widget.cost_analysis_api (docs/creator/Widget.cost_analysis_api.dg),
// behind one Custom API per HTTP method (a Custom API has a single method): all OAuth2, all users, one parameter
// `quo_data` = JSON {"fn":"<route>","data":{…request of that function…}}; the function picks "fn" (if / else if).
export const ROUTER_API = {
  fn: 'Widget.cost_analysis_api', param: 'quo_data', publicKey: '',
  // A Custom API is linked to ONE app environment and its link name is unique, so each environment has its own set.
  // The widget picks the set of the environment it runs in (UTIL.getInitParams().envUrlFragment).
  names: {
    development: { GET: 'Widget_Cost_Analysis_GET', POST: 'Widget_Cost_Analysis_POST', PUT: 'Widget_Cost_Analysis_PUT', DELETE: 'Widget_Cost_Analysis_DELETE' },
    stage: { GET: 'Widget_Cost_Analysis_GET_Stage', POST: 'Widget_Cost_Analysis_POST_Stage', PUT: 'Widget_Cost_Analysis_PUT_Stage', DELETE: 'Widget_Cost_Analysis_DELETE_Stage' },
    production: { GET: 'Widget_Cost_Analysis_GET_Prod', POST: 'Widget_Cost_Analysis_POST_Prod', PUT: 'Widget_Cost_Analysis_PUT_Prod', DELETE: 'Widget_Cost_Analysis_DELETE_Prod' }
  }
};
// The functions behind ROUTER_API (route = "fn" value, method = which of the 4 Custom APIs). name = old Custom API, messages only.
export const API = {
  bundle: { name: 'Widget_Get_Cost_analysis', fn: 'Widget.get_cost_analysis', method: 'GET', param: 'quo_data', publicKey: '', route: 'get_cost_analysis' },      // Widget.get_cost_analysis
  workPackages: { name: 'Widget_Get_Work_packages', fn: 'Widget.get_work_packages', method: 'GET', param: 'quo_data', publicKey: '', route: 'get_work_packages' }, // Widget.get_work_packages
  // Pipeline stage: {"ID","action":"list"} → CRM Deals Stage picklist; {"ID","action":"update","stage"} → CRM deal + Estimate.Deal_Stage
  // Terms & Conditions: Widget.terms(string quo_data) — {ID, action:get|template|save, …} (docs/creator/Widget.terms.dg)
  terms: { name: 'Widget_Terms', fn: 'Widget.terms', method: 'POST', param: 'quo_data', publicKey: '', route: 'terms' },
  dealStage: { name: 'Widget_Deal_Stage', fn: 'Widget.deal_stage', method: 'POST', param: 'quo_data', publicKey: '', route: 'deal_stage' },           // Widget.deal_stage
  // Cascading Category → Type → Brand → Model → SKU options: Widget.get_sku_options(string quo_data)
  // in {"category_id","type_id","brand_id","model"} → out {selected, categories, types, brands, models, skus}
  // BOQ create / update / delete for one Estimate: Widget.sync_boq(string estimate_id) — body {"estimate_id":"<Estimate ID>"}.
  // Normally run by Widget.createupdateestimate itself; the widget calls this API only when the save reply shows the sync did not run.
  syncBoq: { name: 'Widget_Sync_BOQ', fn: 'Widget.sync_boq', method: 'POST', param: 'estimate_id', publicKey: '', route: 'sync_boq' },
  skuOptions: { name: 'Widget_Get_Option_SKU_Included_ALL', fn: 'Widget.get_sku_options', method: 'GET', param: 'quo_data', publicKey: '', route: 'get_sku_options' },
  // Version control: your existing Widget.createupdateestimate(string response). Body {"estimate":{action:"create"|"update",…}}
  saveVersion: { name: 'Widget_Create_Update_Quote', fn: 'Widget.createupdateestimate', method: 'POST', param: 'response', publicKey: '', route: 'createupdateestimate' },
  // Logistics tab (docs/creator/Widget.logistics.dg): "get" / "file" read through GET, every save through POST.
  logistics: { name: 'Widget_Logistics', fn: 'Widget.logistics', method: 'GET', param: 'quo_data', publicKey: '', route: 'logistics' },
  logisticsSave: { name: 'Widget_Logistics', fn: 'Widget.logistics', method: 'POST', param: 'quo_data', publicKey: '', route: 'logistics' },
  // Documents + customs % per line (docs/creator/Widget.logistics_docs.dg). Optional: the tab works without it.
  logisticsDocs: { name: 'Widget_Logistics', fn: 'Widget.logistics_docs', method: 'GET', param: 'quo_data', publicKey: '', route: 'logistics_docs' },
  logisticsDocsSave: { name: 'Widget_Logistics', fn: 'Widget.logistics_docs', method: 'POST', param: 'quo_data', publicKey: '', route: 'logistics_docs' }
};

// User-facing messages for version control (technical details go to the console only).
export const GENERIC_ERROR = 'Something went wrong. Please contact the administrator.';

// VAT by entity (context.entity from Widget.get_cost_analysis): the single source of the tax rate everywhere in the widget.
export const ENTITY_TAX_RATE = { UAE: 5, SAUDI: 15 };
export const VERSION_MSG = {
  created: (v) => 'Changes saved as new version ' + v + '.',
  updated: (v) => 'Version ' + v + ' updated successfully.',
  duplicated: (q) => 'Duplicate quotation ' + (q ? q + ' ' : '') + 'created successfully.',
  duplicateFailed: 'Unable to create the duplicate quotation. Please contact the administrator.',
  stage: (s) => 'Deal stage updated to ' + s + '.',
  failed: GENERIC_ERROR,
  declined: 'This quotation version is declined and cannot be changed.',
  alreadyApproved: 'Another version of this deal is already approved.',
  locked: 'This quotation version is already approved or declined.',
  approved: 'This version is approved and is read-only.',
  milestones: 'Payment milestones must total 100% and each needs a percentage above 0.',
  incomplete: 'Complete each new line item (SKU or item description, and a quantity above 0) before saving.',
  expiryRequired: 'Enter the expiry date of the new version.',
  expiryPast: 'The expiry date of the new version cannot be in the past.',
  booksFailed: 'Zoho Books could not be updated, so the status was not changed. Please contact the administrator.'
};

// Shown instead of technical errors when work packages / lines cannot be loaded (details go to the console).
export const WP_UNAVAILABLE = 'Estimate details are currently unavailable. Please contact the administrator.';

// Quotation PDF letterhead (the issuing company — edit here if the legal details change).
export const COMPANY_PROFILE = {
  brand: '2.0 Concepts',
  tagline: 'Audio Visual Architects',
  legalName: 'Two Point Zero Technical Services LLC',
  address: ['Office # 4, EAMA Property', 'Al Marabea Street, Industrial Area 1', 'Al Quoz Dubai 0000', 'United Arab Emirates'],
  taxId: 'TRN100590019400003'
};
