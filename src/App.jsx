import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getTerms, getCostAnalysis, getWorkPackages, readParams, saveVersion, openEstimateAfterReload, clearCache, setSkuCountry, syncBoq, backToProject, projectFromAction, goHome, getDeals, getProductFile } from './api/source.js';
import { useExit } from './lib/useExit.js';
import { buildSummary, applyLineEdit, categoryTotalsOf, normalizeVersions, entityTaxRate, milestoneRows } from './lib/calc.js';
import { makeMoney, MoneyProvider, decimalsOf } from './lib/money.js';
import { WP_UNAVAILABLE, VERSION_MSG, COMPANY_PROFILE } from './config/constants.js';
import { versionChanges, lineDiff, sameScope } from './lib/changes.js';
import { hasText } from './lib/html.js';
import { setCategories } from './lib/categories.js';
import { versionLabelOf, versionNameOf } from './lib/versions.js';
import { buildVersionPayload, incompleteLines } from './lib/versionPayload.js';
import { buildQuotePdf, quoteFileName, saveBlob } from './lib/quotePdf.js';
import { buildTechnicalPdf } from './lib/technicalPdf.js';
import { buildZip, base64Bytes } from './lib/zip.js';
import { DOC_FIELDS, docName } from './lib/itemDocs.js';
import CaHeader from './components/layout/CaHeader.jsx';
import DevNotice from './components/common/DevNotice.jsx';
import LogisticsView from './components/logistics/LogisticsView.jsx';
import { setRecordsEstimate } from './api/records.js';
import TermsView, { fromReply, combinedText, payInline } from './components/documents/TermsView.jsx';
import MasterSowView from './components/documents/MasterSowView.jsx';
import MilestonesPanel from './components/panels/MilestonesPanel.jsx';
import StageProgress from './components/deal/StageProgress.jsx';
import CostSummary from './components/summary/CostSummary.jsx';
import Proposals from './components/proposals/Proposals.jsx';
import WorkPackagesView from './components/workpackages/WorkPackagesView.jsx';
import StageModal from './components/deal/StageModal.jsx';
import Toast from './components/layout/Toast.jsx';
import VersionBar from './components/version/VersionBar.jsx';
import DuplicateModal from './components/version/DuplicateModal.jsx';
import SaveChoiceModal from './components/version/SaveChoiceModal.jsx';
import ApprovedModal from './components/version/ApprovedModal.jsx';
import HistoryDrawer from './components/version/HistoryDrawer.jsx';
import { buildHistoryItems } from './lib/history.js';
import { buildBoqCsv } from './lib/boqCsv.js';
import { isDeclinedStatus, isApprovedStatus } from './lib/quoteStatus.js';
import { DivisionProvider } from './lib/divisions.js';

// Stable empty values: a fresh [] / {} per render would look like a change and re-run effects.
const NONE = [];
const NO_EDITS = {};
const plainText = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
// History line for an edited scope field: only the part that changed (common start / end trimmed), shortened.
function scopeHistory(orig, html) {
  const before = plainText(orig.html);
  const after = plainText(html);
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end += 1;
  const cut = (text) => {
    const middle = text.slice(start, text.length - end).trim();
    if (!middle) return '—';
    return '"' + (start > 0 ? '…' : '') + (middle.length > 70 ? middle.slice(0, 70) + '…' : middle) + (end > 0 ? '…' : '') + '"';
  };
  const from = before ? cut(before) : '—';
  const to = after ? cut(after) : '—';
  return { kind: 'scope', field: orig.title, from, to, text: orig.title + ': ' + from + ' → ' + to };
}

// The view (tab, open panel, selected version, display currency) survives the reload that follows a successful save.
const VIEW_KEY = 'cost-analysis:view';
function readSavedView() {
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY) || 'null');
    sessionStorage.removeItem(VIEW_KEY);
    return v && Date.now() - v.at < 120000 ? v : null;
  } catch (e) { return null; }
}
function saveViewAndReload(state, delay) {
  try { sessionStorage.setItem(VIEW_KEY, JSON.stringify({ ...state, at: Date.now() })); } catch (e) { /* storage blocked: reload anyway */ }
  setTimeout(() => window.location.reload(), delay);
}



// `Layout` (optional, design preview only): renders the same state and actions with another layout. Production passes none.
export default function App({ Layout }) {
  const [raw, setRaw] = useState(null);
  const [error, setError] = useState('');
  const [fromProject, setFromProject] = useState('');             // Project ID when opened from the Project Widget → Back button
  const [view, setView] = useState('summary');
  const [visited, setVisited] = useState({ summary: true });   // a tab renders on first open, then stays mounted
  const [versionId, setVersionId] = useState('');
  const [panel, setPanel] = useState(null);
  const [wps, setWps] = useState(null);
  const [wpsError, setWpsError] = useState('');
  const [displayCode, setDisplayCode] = useState('');
  const [drafts, setDrafts] = useState({});                     // versionId → new line items (base currency)
  const [stageOpen, setStageOpen] = useState(false);
  const [stageTarget, setStageTarget] = useState(null);   // pipeline step that was clicked (null = current stage)
  const [edits, setEdits] = useState({});                       // versionId → {lineId: edited copy of a Creator line}
  const [removed, setRemoved] = useState({});
  const [orders, setOrders] = useState({});                     // versionId → AV package ids in the dragged order
  const [renames, setRenames] = useState({});                   // versionId → {packageId: new AV package name}
  const [newPackages, setNewPackages] = useState({});           // versionId → AV packages added in the widget (no lines yet)                   // versionId → [Creator line ids deleted]
  const [toast, setToast] = useState(null);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [saveChoiceOpen, setSaveChoiceOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);                  // bumps after a save: work packages are read again from Creator
  const params = useRef(null);
  const wpsFor = useRef('');                                       // version whose lines are on screen (kept during a refresh)
  const [historyOpen, setHistoryOpen] = useState(false);
  const [scopeEdits, setScopeEdits] = useState({});
  const [msEdits, setMsEdits] = useState(null);                   // edited payment milestones of the opened quote (null = unchanged)
  const [scopeReset, setScopeReset] = useState(0);
  const [approvedPrompt, setApprovedPrompt] = useState({ open: false, projectId: '', versionName: '' });   // after Approve: stay or go to the Project
  const [statusBusy, setStatusBusy] = useState('');                // versionId whose quote status is being saved              // scope key → edited HTML (opened quote only)
  const [duplicateError, setDuplicateError] = useState('');
  const [saving, setSaving] = useState('');                     // '' | 'create' | 'update'
  const [saveError, setSaveError] = useState('');
  const seq = useRef(0);
  const [restoredView] = useState(readSavedView);                // read once (initializer), not on every render
  const restored = useRef(restoredView);
  const caId = useRef('');              // cost analysis the header picker shows (the entry record), unchanged by version switches

  useEffect(() => {
    let alive = true;
    readParams()
      .then((p) => { params.current = p; setFromProject(projectFromAction(p.act_ion)); return getCostAnalysis(p); })
      .then((b) => {
        if (!alive) return;
        const r = restored.current;
        const ids = new Set(b.costing.versions.map((v) => v.id));
        caId.current = String(b.costing.currentVersionId);
        setRaw(b);
        setVersionId(b.costing.currentVersionId);
        // Restored view on another version (after a save / reload): load that version as the opened quote.
        if (r && ids.has(r.versionId) && String(r.versionId) !== String(b.costing.currentVersionId)) {
          getCostAnalysis({ ...params.current, quo_id: r.versionId })
            .then((b2) => { if (!alive) return; params.current = { ...params.current, quo_id: r.versionId }; setRaw(b2); setVersionId(String(r.versionId)); })
            .catch((e) => console.error('[cost-analysis] restore version failed', e));
        }
        setDisplayCode(r && r.displayCode ? r.displayCode : b.context.currency);
        if (r && r.view) { setView(r.view); setVisited((s) => ({ ...s, [r.view]: true })); }
        if (r && r.panel) setPanel(r.panel);
      })
      .catch((e) => alive && setError(String((e && e.message) || e)));
    return () => { alive = false; };
  }, []);

  // Header cost analysis picker: load the other record in place (no page reload); tab and currency stay, unsaved edits are dropped.
  const [switching, setSwitching] = useState(false);
  const openCostAnalysis = (id) => {
    const dirty = [edits, removed, renames, orders, newPackages, drafts, scopeEdits].some((m) => Object.values(m || {}).some((v) => v && (typeof v !== 'object' || Object.keys(v).length))) || !!msEdits;
    if (dirty && !window.confirm('You have unsaved changes on this cost analysis. Switch and discard them?')) return;
    setSwitching(true);
    getCostAnalysis({ ...params.current, quo_id: id })
      .then((b) => {
        params.current = { ...params.current, quo_id: id }; caId.current = String(id);
        setEdits({}); setRemoved({}); setRenames({}); setOrders({}); setNewPackages({}); setDrafts({}); setScopeEdits({}); setMsEdits(null); setScopeReset((n) => n + 1);
        setWps(null); setWpsError(''); wpsFor.current = ''; setPanel(null);
        setRaw(b); setVersionId(b.costing.currentVersionId);
        setSwitching(false);   // fromProject stays: Back still returns to the project the page was opened from
      })
      .catch((e) => { console.error('[cost-analysis] open cost analysis failed', e); setSwitching(false); setToast({ tone: 'error', text: 'Could not open that cost analysis. Please try again.' }); });
  };

  // Quote version picker / Proposals row: the selected version is loaded as the opened quote, so its own payment milestones,
  // Terms & Conditions and scopes show and can be edited (not the values of the version the page was opened on).
  // Line edits stay per version; unsaved milestone / T&C / scope edits belong to the previous version and are dropped (asked first).
  const [versionLoading, setVersionLoading] = useState('');
  const selectVersion = (id) => {
    id = String(id || '');
    if (!id || !raw || id === String(versionId)) return;
    if (id === String(raw.costing.currentVersionId)) { setVersionId(id); return; }
    const docDirty = Object.keys(scopeEdits).length > 0 || !!msEdits;
    if (docDirty && !window.confirm('You have unsaved Payment Terms / Terms & Conditions changes on this version. Switch and discard them?')) return;
    setVersionLoading(id);
    getCostAnalysis({ ...params.current, quo_id: id })
      .then((b) => {
        params.current = { ...params.current, quo_id: id };
        setScopeEdits({}); setMsEdits(null); setScopeReset((n) => n + 1);
        setRaw(b); setVersionId(b.costing.versions.some((v) => String(v.id) === id) ? id : b.costing.currentVersionId);
        setVersionLoading('');
      })
      .catch((e) => { console.error('[cost-analysis] open version failed', e); setVersionLoading(''); setToast({ tone: 'error', text: 'Could not open that version. Please try again.' }); });
  };

  // CRM deal stage: the bundle carries the stage stored on the Estimate (Deal_Stage), which is stale when the stage was
  // changed in Zoho CRM. The live stage is read from the CRM deal (Widget.deal_stage "deals", same deal id) and shown instead.
  const liveStageFor = useRef('');
  const [liveStage, setLiveStage] = useState(null);   // {key: CRM deal id, stage}
  useEffect(() => {
    const d = raw && raw.deal;
    if (!d || !/^\d+$/.test(String(d.crmDealId || '')) || !String(d.title || '').trim()) return;
    const key = String(d.crmDealId);
    if (liveStageFor.current === key) return;
    liveStageFor.current = key;
    getDeals(raw.costing.currentVersionId, String(d.title).trim().slice(0, 60))
      .then((r) => {
        const hit = ((r && r.deals) || []).find((x) => String(x.id) === key);
        console.info('[cost-analysis] live CRM stage', { deal: key, stored: d.stage, crm: hit && hit.stage });
        if (hit && hit.stage) setLiveStage((cur) => (cur && cur.key === key && cur.saved ? cur : { key, stage: hit.stage }));
      })
      .catch((e) => console.warn('[cost-analysis] live CRM stage unavailable', e));
  }, [raw]);

  // Version numbers normalised once (never a record ID); quotes carry the same number as their version.
  const bundle = useMemo(() => {
    if (!raw) return null;
    setCategories(raw.costing.categories);              // Category form order + colours for every view
    setSkuCountry(raw.context.estimateCountryId || raw.context.countryId);   // items are filtered by the quote's country (the one shown in the header)
    const versions = normalizeVersions(raw.costing.versions);
    const no = new Map(versions.map((v) => [v.id, v.version]));
    const quotes = raw.costing.quotes.map((q) => ({ ...q, version: no.get(q.versionId) || q.version }));
    return { ...raw, costing: { ...raw.costing, versions, quotes } };
  }, [raw]);

  // Work packages load lazily (Work Packages tab or BOQ panel), once per version.
  const needWps = true;   // lines are needed by Update Changes / Duplicate / PDF, so they load with the page (once per version)
  useEffect(() => {
    if (!needWps || !versionId) return;
    let alive = true;
    if (wpsFor.current !== versionId) setWps(null);   // a refresh of the same version keeps its lines on screen until the new ones arrive
    wpsFor.current = versionId;
    setWpsError('');
    getWorkPackages(versionId)
      .then((w) => alive && setWps(w))
      .catch((e) => {
        // Technical detail for debugging only; the user sees a plain message.
        console.error('[cost-analysis] work packages unavailable', e && e.code, e);
        if (alive) setWpsError(WP_UNAVAILABLE);
      });
    return () => { alive = false; };
  }, [needWps, versionId, reloadKey]);

  const money = useMemo(() => makeMoney(bundle ? bundle.context.currency : 'AED', displayCode), [bundle, displayCode]);
  // Quote Division (header dropdown; Estimate.Division, first from the CRM deal). divisionPick = the value just saved here.
  const [divisionPick, setDivisionPick] = useState(null);
  const divisions = useMemo(() => {
    const options = (bundle && Array.isArray(bundle.context.divisions)) ? bundle.context.divisions : [];
    const id = String(divisionPick != null ? divisionPick : ((bundle && bundle.context.divisionId) || ''));
    const hit = options.find((d) => String(d.id) === id);
    return { options, defaultId: hit ? id : '', defaultName: hit ? (hit.name || hit.code || '') : '' };
  }, [bundle, divisionPick]);
  useEffect(() => { setDivisionPick(null); }, [bundle && bundle.deal && bundle.deal.crmDealId]);   // another deal opened
  const divisionRef = useRef(divisions);
  divisionRef.current = divisions;
  // UAE quotes show AED / USD, KSA quotes SAR / USD: a display currency outside that pair falls back to the base currency.
  useEffect(() => { if (bundle && displayCode && displayCode !== 'USD' && displayCode !== bundle.context.currency) setDisplayCode(bundle.context.currency); }, [bundle, displayCode]);

  const version = useMemo(
    () => (bundle ? bundle.costing.versions.find((v) => v.id === versionId) || bundle.costing.versions[0] : null),
    [bundle, versionId]
  );
  const versionDrafts = drafts[versionId] || NONE;
  const versionEdits = edits[versionId] || NO_EDITS;
  const versionRemoved = removed[versionId] || NONE;
  const versionRenames = renames[versionId] || NO_EDITS;
  useEffect(() => { setSaveError(''); }, [versionDrafts, versionEdits, versionRemoved, versionRenames]);   // a fresh edit clears the last message
  // Creator lines (minus deleted, with edited copies) + new line items: one list feeds the work packages, BOQ, totals and PDF.
  // A version without lines still gets one work package so the first cost line item can be added.
  // VAT of the quote's entity (UAE 5%, Saudi Arabia 15%): the one rate used for every tax amount, milestone and save.
  const taxRate = bundle ? entityTaxRate(bundle.context) : 0;
  // Approved version: strictly read-only (line items, AV packages, scopes). Its Project (Accepted_Estimate) opens with View Project.
  const approvedQuote = bundle ? bundle.costing.quotes.find((q) => q.versionId === versionId && isApprovedStatus(q.status)) : null;
  // Once ANY version of the quote is accepted, the whole quote is read-only (every version, every tab); only Duplicate stays.
  const acceptedQuote = bundle ? bundle.costing.quotes.find((q) => isApprovedStatus(q.status)) : null;
  const versionApproved = !!approvedQuote || !!acceptedQuote;
  setRecordsEstimate(versionId, bundle && bundle.context.user && bundle.context.user.name);
  const approvedProjectId = acceptedQuote && acceptedQuote.projectId ? String(acceptedQuote.projectId) : '';
  const [gonePackages, setGonePackages] = useState({});   // saved AV packages removed (unsaved change), per version
  const lockedRef = useRef(false);
  lockedRef.current = versionApproved;
  const wpsView = useMemo(() => {
    if (!wps) return null;
    const lines = wps.lines.filter((l) => !versionRemoved.includes(l.id)).map((l) => (versionEdits[l.id] ? { ...versionEdits[l.id], isEditing: true } : l));
    const added = newPackages[versionId] || NONE;
    // The starting package stays while it holds new lines or a new name, also after another AV package is added.
    const first = versionId + '_WP_1';
    const keepFirst = !wps.workPackages.length && (!added.length || versionDrafts.some((l) => l.workPackageId === first) || !!versionRenames[first]);
    const gone = gonePackages[versionId] || NONE;
    const base = (wps.workPackages.length ? wps.workPackages : keepFirst ? [{ id: first, code: 'AV01', name: 'General' }] : [])
      .filter((w) => !gone.includes(w.id))
      .map((w) => (versionRenames[w.id] ? { ...w, name: versionRenames[w.id], renamedFrom: w.name } : w));
    const order = orders[versionId];
    const rank = (w, i) => { const k = order ? order.indexOf(w.id) : -1; return k < 0 ? 10000 + i : k; };
    // Codes follow the order shown (AV01, AV02 …), also after a drag-and-drop reorder.
    const all = [...base, ...added].map((w, i) => [rank(w, i), w]).sort((a, b) => a[0] - b[0])
      .map((x, i) => ({ ...x[1], code: 'AV' + String(i + 1).padStart(2, '0') }));
    return { ...wps, tax: { rate: taxRate }, workPackages: all, lines: [...lines, ...versionDrafts] };
  }, [wps, taxRate, versionDrafts, versionEdits, versionRemoved, versionId, newPackages, versionRenames, gonePackages, orders]);
  // AV packages with saved lines in a new order (2PO-I110): one change, saved into the same quote (Package_Order).
  const reordered = useMemo(() => {
    if (!wps || !wpsView || !orders[versionId]) return false;
    const saved = new Set(wps.lines.map((l) => l.workPackageId));
    const before = wps.workPackages.filter((w) => saved.has(w.id)).map((w) => w.id).join('|');
    const now = wpsView.workPackages.filter((w) => saved.has(w.id)).map((w) => w.id).join('|');
    return before !== now;
  }, [wps, wpsView, orders, versionId]);
  // Drag-and-drop: move package `fromId` to the place of `toId`.
  const reorderPackage = useCallback((fromId, toId) => {
    if (lockedRef.current || !wpsView || fromId === toId) return;
    const ids = wpsView.workPackages.map((w) => w.id);
    const from = ids.indexOf(fromId); const to = ids.indexOf(toId);
    if (from < 0 || to < 0) return;
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    setOrders((o) => ({ ...o, [versionId]: ids }));
  }, [wpsView, versionId]);
  // Renamed packages that already have saved lines (a rename of an empty or new package is not a change on its own).
  const renamedPackages = useMemo(
    () => (wps ? Object.keys(versionRenames).filter((id) => wps.lines.some((l) => l.workPackageId === id)) : NONE),
    [wps, versionRenames]
  );
  // Scopes belong to the opened quote: they are editable (and counted as changes) only while that version is selected.
  const scopeEditable = !!bundle && versionId === bundle.costing.currentVersionId && !versionApproved;
  const originalScopes = bundle ? bundle.costing.scopes || [] : NONE;
  const scopeChanged = useMemo(
    () => (scopeEditable ? originalScopes.filter((s) => scopeEdits[s.key] !== undefined && !sameScope(scopeEdits[s.key], s.html)).map((s) => s.key) : NONE),
    [scopeEditable, originalScopes, scopeEdits]
  );
  const scopesNow = useMemo(() => originalScopes.map((s) => (scopeEdits[s.key] !== undefined ? { ...s, html: scopeEdits[s.key] } : s)), [originalScopes, scopeEdits]);
  // Payment milestones belong to the opened quote too: editable on the same terms as the scopes, saved into that quote.
  const originalTerms = bundle ? bundle.costing.paymentTerms || NONE : NONE;
  const termsNow = scopeEditable && msEdits ? msEdits : originalTerms;
  const msKey = (list) => JSON.stringify(list.map((t) => [String(t.id), String(t.name || '').trim(), Number(t.percentage) || 0, String(t.terms || '').trim()]));
  const milestonesChanged = scopeEditable && !!msEdits && msKey(msEdits) !== msKey(originalTerms);
  const msTotal = Math.round(termsNow.reduce((sum, t) => sum + (Number(t.percentage) || 0), 0) * 100) / 100;
  const milestonesInvalid = milestonesChanged && (msTotal !== 100 || !termsNow.length || termsNow.some((t) => !(Number(t.percentage) > 0)));
  const editMilestones = useCallback((list) => { if (!lockedRef.current) setMsEdits(list); }, []);
  const changes = useMemo(
    () => versionChanges({ originals: wps ? wps.lines : [], edits: versionEdits, removed: versionRemoved, drafts: versionDrafts, scopeChanged, renamed: renamedPackages, milestonesChanged, reordered }),
    [wps, versionEdits, versionRemoved, versionDrafts, scopeChanged, renamedPackages, milestonesChanged, reordered]
  );
  // Totals: Creator's category totals, corrected by the difference of every changed / deleted line, plus new lines.
  const summary = useMemo(() => {
    const originals = wps ? wps.lines : [];
    const changedOrig = originals.filter((o) => versionRemoved.includes(o.id) || (versionEdits[o.id] && lineDiff(o, versionEdits[o.id]).length));
    const changedNow = changedOrig.filter((o) => !versionRemoved.includes(o.id)).map((o) => versionEdits[o.id]);
    const minus = categoryTotalsOf(changedOrig).map((t) => ({ ...t, cost: -t.cost, price: -t.price }));
    // Once the cost line items are loaded, every category value is calculated from those lines (existing, edited, deleted and newly added);
    // Creator's Price_Summary totals are only the fallback while the lines are unavailable.
    const s = wpsView
      ? buildSummary(categoryTotalsOf(wpsView.lines))
      : buildSummary([...(version ? version.categoryTotals : []), ...minus, ...categoryTotalsOf(changedNow), ...categoryTotalsOf(versionDrafts)]);
    const tax = Math.round(s.total.price * taxRate) / 100;   // total price × entity VAT, 2 decimals
    return { ...s, total: { ...s.total, taxRate, tax, grand: Math.round((s.total.price + tax) * 100) / 100 } };
  }, [version, wps, wpsView, versionDrafts, versionEdits, versionRemoved, taxRate]);
  const versionLabel = versionLabelOf(version);

  const changeView = useCallback((v) => { setView(v); setVisited((s) => (s[v] ? s : { ...s, [v]: true })); }, []);
  const togglePanel = useCallback((p) => setPanel((cur) => (cur === p ? null : p)), []);
  const closePanel = useCallback(() => setPanel(null), []);

  // ---- Cost line items: add / edit / delete (base currency). Creator lines are edited as copies, never in place. ----
  const addLine = useCallback((workPackageId) => {
    if (lockedRef.current) return;
    seq.current += 1;
    const line = {
      id: 'new-' + Date.now() + '-' + seq.current, isNew: true, workPackageId, ids: divisionRef.current.defaultId ? { division: divisionRef.current.defaultId } : {},
      category: '', type: '', vendor: '', brand: '', model: '', sku: '', productId: '', description: '', uom: '', warranty: '', extendedWarranty: '',
      division: divisionRef.current.defaultName,   // new lines start with the header Division
      quantity: 1, unitCost: 0, markup: 20, unitPrice: 0
    };
    setDrafts((d) => ({ ...d, [versionId]: [...(d[versionId] || []), line] }));
  }, [versionId]);
  // ---- AV packages (reference: "New AV package"). A package is the Work_Package name its Cost Line Items share;
  // a new one lives here until it has lines, then the lines carry its name to Creator on save. ----
  const addPackage = useCallback((name) => {
    if (lockedRef.current) return VERSION_MSG.approved;
    const clean = String(name || '').trim();
    if (!clean || !wpsView) return 'Enter a name for the AV package.';
    if (wpsView.workPackages.some((w) => w.name.trim().toLowerCase() === clean.toLowerCase())) return 'An AV package with this name already exists.';
    const maxNo = Math.max(0, ...wpsView.workPackages.map((w) => Number(String(w.code).replace(/\D/g, '')) || 0));
    const code = 'AV' + String(maxNo + 1).padStart(2, '0');
    setNewPackages((p) => ({ ...p, [versionId]: [...(p[versionId] || []), { id: versionId + '_WP_NEW_' + Date.now(), code, name: clean, isNew: true }] }));
    return '';
  }, [wpsView, versionId]);
  // Remove an AV package: a new one is dropped; a saved one has all its lines deleted on save (a package exists only
  // through its lines). Kept as unsaved changes, so Discard brings it back.
  const removePackage = useCallback((packageId) => {
    if (lockedRef.current) return;
    setNewPackages((p) => ({ ...p, [versionId]: (p[versionId] || []).filter((w) => w.id !== packageId) }));
    setDrafts((d) => ({ ...d, [versionId]: (d[versionId] || []).filter((l) => l.workPackageId !== packageId) }));
    const saved = wps ? wps.lines.filter((l) => l.workPackageId === packageId).map((l) => l.id) : [];
    if (saved.length) {
      setRemoved((r) => ({ ...r, [versionId]: [...new Set([...(r[versionId] || []), ...saved])] }));
      setEdits((e) => { const v = { ...(e[versionId] || {}) }; saved.forEach((id) => delete v[id]); return { ...e, [versionId]: v }; });
    }
    setGonePackages((g) => ({ ...g, [versionId]: [...new Set([...(g[versionId] || []), packageId])] }));
  }, [versionId, wps]);
  // Rename an AV package: the new name is written to the Work_Package of all its Cost Line Items on save.
  const renamePackage = useCallback((packageId, name) => {
    if (lockedRef.current) return VERSION_MSG.approved;
    const clean = String(name || '').trim();
    if (!clean || !wpsView) return 'Enter a name for the AV package.';
    if (wpsView.workPackages.some((w) => w.id !== packageId && w.name.trim().toLowerCase() === clean.toLowerCase())) return 'An AV package with this name already exists.';
    if ((newPackages[versionId] || []).some((w) => w.id === packageId)) {
      setNewPackages((p) => ({ ...p, [versionId]: (p[versionId] || []).map((w) => (w.id === packageId ? { ...w, name: clean } : w)) }));
      return '';
    }
    const original = ((wps && wps.workPackages.find((w) => w.id === packageId)) || { name: 'General' }).name;
    setRenames((r) => {
      const v = { ...(r[versionId] || {}) };
      if (clean === original) delete v[packageId]; else v[packageId] = clean;
      return { ...r, [versionId]: v };
    });
    return '';
  }, [wpsView, wps, newPackages, versionId]);
  const originalOf = useCallback((id) => (wps ? wps.lines.find((l) => l.id === id) : null), [wps]);
  // Applies fn to a new line, or to the edited copy of a Creator line (created from the original on first edit).
  const updateLine = useCallback((id, fn) => {
    if (lockedRef.current) return;
    if ((drafts[versionId] || []).some((l) => l.id === id)) {
      setDrafts((d) => ({ ...d, [versionId]: (d[versionId] || []).map((l) => (l.id === id ? fn(l) : l)) }));
      return;
    }
    const orig = originalOf(id);
    if (!orig) return;
    setEdits((e) => {
      const cur = (e[versionId] || {})[id] || { ...orig, ids: { ...(orig.ids || {}) } };
      return { ...e, [versionId]: { ...(e[versionId] || {}), [id]: fn(cur) } };
    });
  }, [drafts, versionId, originalOf]);
  const editLine = useCallback((id, field, value) => updateLine(id, (l) => applyLineEdit(l, field, value)), [updateLine]);
  const patchLine = useCallback((id, patch) => updateLine(id, (l) => {
    const next = { ...l, ...patch, ids: { ...(l.ids || {}), ...(patch.ids || {}) } };
    return patch.unitCost !== undefined ? applyLineEdit(next, 'unitCost', patch.unitCost) : next;
  }), [updateLine]);
  const startEdit = useCallback((id) => updateLine(id, (l) => l), [updateLine]);
  const cancelEdit = useCallback((id) => {
    setEdits((e) => { const v = { ...(e[versionId] || {}) }; delete v[id]; return { ...e, [versionId]: v }; });
  }, [versionId]);
  const removeLine = useCallback((id) => {
    if (lockedRef.current) return;
    if ((drafts[versionId] || []).some((l) => l.id === id)) {
      setDrafts((d) => ({ ...d, [versionId]: (d[versionId] || []).filter((l) => l.id !== id) }));
      return;
    }
    setRemoved((r) => ({ ...r, [versionId]: [...(r[versionId] || []).filter((x) => x !== id), id] }));
    setEdits((e) => { const v = { ...(e[versionId] || {}) }; delete v[id]; return { ...e, [versionId]: v }; });
  }, [drafts, versionId]);
  const editScope = useCallback((key, html) => { if (!lockedRef.current) setScopeEdits((cur) => ({ ...cur, [key]: html })); }, []);
  const discardChanges = useCallback(() => {
    setScopeEdits({}); setScopeReset((n) => n + 1); setMsEdits(null);
    setDrafts((d) => ({ ...d, [versionId]: [] }));
    setEdits((e) => ({ ...e, [versionId]: {} }));
    setRemoved((r) => ({ ...r, [versionId]: [] }));
    setNewPackages((p) => ({ ...p, [versionId]: [] }));
    setGonePackages((g) => ({ ...g, [versionId]: [] }));
    setRenames((r) => ({ ...r, [versionId]: {} }));
    setOrders((o) => ({ ...o, [versionId]: null }));
  }, [versionId]);

  // ---- Pipeline stage: saved by Widget.deal_stage, then reflected in the header and the pipeline ----
  const openStage = useCallback((step) => { setStageTarget(step || null); setStageOpen(true); }, []);
  const closeStage = useCallback(() => setStageOpen(false), []);
  // Success: show it for 3 s, then reload the page in the same view.
  // Success: the widget stays as it is and re-reads the saved values from Creator in the background
  // (no page reload). Only if that read fails is the page reloaded, in the same view.
  const succeed = useCallback((text, nextVersionId) => {
    setToast({ tone: 'success', text });
    setTimeout(() => setToast((t) => (t && t.tone === 'success' ? null : t)), 3000);
    const target = String(nextVersionId || versionId);
    clearCache();
    getCostAnalysis(params.current)
      .then((b) => {
        const ids = new Set(b.costing.versions.map((v) => String(v.id)));
        if (!ids.has(target) && nextVersionId) throw new Error('Saved version ' + target + ' not returned by Creator yet');
        setRaw(b);
        setVersionId(ids.has(target) ? target : b.costing.currentVersionId);
        setDrafts({}); setEdits({}); setRemoved({}); setNewPackages({}); setRenames({}); setGonePackages({}); setOrders({});
        setScopeEdits({}); setScopeReset((n) => n + 1); setMsEdits(null);
        setReloadKey((k) => k + 1);
        setSaving('');
      })
      .catch((err) => {
        console.error('[cost-analysis] refresh after save failed, reloading', err);
        saveViewAndReload({ view, panel, versionId: target, displayCode }, 1200);
      });
  }, [view, panel, versionId, displayCode]);

  // Header country (2PO-I108): saved at once on the opened quote (Estimate.Country / Currency), then the page re-reads it;
  // the base currency follows the country (UAE → AED, KSA → SAR) and only that currency and USD are offered.
  const [countryBusy, setCountryBusy] = useState(false);
  const changeCountry = useCallback((countryId) => {
    if (lockedRef.current) { setToast({ tone: 'error', text: VERSION_MSG.approved }); return; }
    if (changes.count > 0) { setToast({ tone: 'error', text: 'Save or discard your unsaved changes before changing the country.' }); return; }
    setCountryBusy(true);
    saveVersion({ estimate: { action: 'country', estimate_id: String(params.current.quo_id || versionId), country_id: String(countryId) } })
      .then(() => { setCountryBusy(false); succeed('Country updated'); })
      .catch((e) => { setCountryBusy(false); setToast({ tone: 'error', text: String((e && e.message) || 'Could not change the country. Please try again.') }); });
  }, [changes.count, versionId, succeed]);

  // Header Division: saved at once on every version of this deal (Estimate.Division); lines keep their own Division.
  const [divisionBusy, setDivisionBusy] = useState(false);
  const changeDivision = useCallback((divisionId) => {
    setDivisionBusy(true);
    saveVersion({ estimate: { action: 'division', estimate_id: String(versionId), division_id: String(divisionId) } })
      .then(() => { setDivisionBusy(false); setDivisionPick(String(divisionId)); setToast({ tone: 'success', text: 'Division updated' }); setTimeout(() => setToast((t) => (t && t.tone === 'success' ? null : t)), 3000); })
      .catch((e) => { setDivisionBusy(false); setToast({ tone: 'error', text: String((e && e.message) || 'Could not change the division. Please try again.') }); });
  }, [versionId]);

  const stageSaved = useCallback((stage) => {
    setRaw((r) => ({ ...r, deal: { ...r.deal, stage } }));
    setLiveStage((cur) => (cur ? { ...cur, stage, saved: true } : cur));
    setStageOpen(false);
    succeed(VERSION_MSG.stage(stage));
  }, [succeed]);

  // ---- Version control (Widget.createupdateestimate) ----
  //   Update Changes → action decided by the changes: "update" (first values only) or "create" (next version)
  //   Duplicate Quote → action "duplicate": a brand-new Quote (new Quote No, no version links)
  const fail = useCallback((what, err, message) => {
    console.error('[cost-analysis] ' + what + ' failed', { code: err && err.code, message: err && err.message, response: err && err.response, error: err });
    setSaving('');
    if (what === 'version duplicate') setDuplicateError(message); else setSaveError(message);
    setToast({ tone: 'error', text: message });
    setTimeout(() => setToast((t) => (t && t.tone === 'error' ? null : t)), 3000);
  }, []);
  // BOQ after a save or an Approve / Decline: the Creator function syncs it (reply.boq); if that did not run (older function),
  // sync it here once. A BOQ status missing in Creator (e.g. "Order Pending") is reported to the user, after the success message.
  const ensureBoq = useCallback((estimateId, reply) => {
    const check = (b) => {
      const missing = (b && b.missing_statuses) || [];
      if (!missing.length) return;
      console.warn('[cost-analysis] BOQ statuses missing in Creator', { estimate: estimateId, missing, boq: b });
      setTimeout(() => {
        setToast({ tone: 'error', text: 'BOQ status ' + missing.map((x) => '"' + x + '"').join(', ') + ' is not set up in Creator. Please contact the administrator.' });
        setTimeout(() => setToast((t) => (t && t.tone === 'error' ? null : t)), 6000);
      }, 3300);
    };
    if (reply && reply.boq && reply.boq.status === 'success') { check(reply.boq); return; }
    if (!estimateId) return;
    syncBoq(estimateId).then((b) => { console.info('[cost-analysis] BOQ synced', b); check(b); })
      .catch((e) => console.error('[cost-analysis] BOQ sync failed', { estimate: estimateId, error: e }));
  }, []);
  // Update Changes with invalid milestones: error toast (and the usual save message), e.g. "exceeds 100% by 20%".
  const alertMilestones = useCallback(() => {
    const text = msTotal > 100 ? 'Payment milestones total ' + msTotal + '%, which exceeds 100% by ' + Math.round((msTotal - 100) * 100) / 100 + '%. Reduce a percentage before updating.' : VERSION_MSG.milestones;
    setSaveError(VERSION_MSG.milestones);
    setToast({ tone: 'error', text });
    setTimeout(() => setToast((t) => (t && t.tone === 'error' ? null : t)), 6000);
  }, [msTotal]);
  const runSave = useCallback((action, duplicate, options) => {
    if (saving || !bundle || !wpsView || !version) return;
    if (action !== 'duplicate' && !changes.action) return;                      // no real change → nothing is saved
    if (action !== 'duplicate' && versionApproved) { setSaveError(VERSION_MSG.approved); return; }   // approved: read-only
    if (milestonesInvalid) { alertMilestones(); return; }
    const bad = incompleteLines(wpsView.lines.filter((l) => l.isNew || versionEdits[l.id]));
    if (bad.length) { setSaveError(VERSION_MSG.incomplete); return; }
    const expiryDate = options && options.expiryDate;
    if (action === 'create' && !expiryDate) { setSaveError(VERSION_MSG.expiryRequired); return; }
    const maxNo = Math.max(0, ...bundle.costing.versions.map((v) => Number(v.version) || 0));
    const oldTotal = (version.categoryTotals || []).reduce((sum, t) => sum + (Number(t.price) || 0), 0);
    const wpNames = new Map(wpsView.workPackages.map((w) => [w.id, w.name]));
    const history = action === 'duplicate'
      ? [{ kind: 'duplicate', text: 'Duplicated from ' + versionNameOf(version) + (duplicate && duplicate.deal_name ? ' into deal ' + duplicate.deal_name : '') }]
      : buildHistoryItems({ originals: wps.lines, edits: versionEdits, removed: versionRemoved, drafts: versionDrafts, oldTotal, newTotal: summary.total.price, currency: bundle.context.currency, wpName: (id) => wpNames.get(id) })
        .concat(renamedPackages.map((id) => {
          const w = wpsView.workPackages.find((x) => x.id === id) || {};
          return { kind: 'renamed', field: 'AV package', from: w.renamedFrom, to: w.name, text: 'AV package renamed: ' + w.renamedFrom + ' → ' + w.name };
        }))
        .concat(scopeChanged.map((key) => scopeHistory(originalScopes.find((s) => s.key === key), scopeEdits[key])))
        .concat(milestonesChanged ? [(() => {
          const text = (list) => list.map((t) => (String(t.name || '').trim() || 'Milestone') + ' ' + (Number(t.percentage) || 0) + '%').join(', ') || '—';
          return { kind: 'scope', field: 'Payment milestones', from: text(originalTerms), to: text(termsNow), text: 'Payment milestones: ' + text(originalTerms) + ' → ' + text(termsNow) };
        })()] : []);
    // Update in place: edited lines + every line of a renamed package are written; deleted lines are removed.
    const updateIds = [...changes.editedIds, ...wpsView.lines.filter((l) => !l.isNew && renamedPackages.includes(l.workPackageId)).map((l) => l.id)];
    const payload = buildVersionPayload({
      action, version, nextVersionHint: 'V.' + (maxNo + 1), opened: version.id === bundle.costing.currentVersionId,
      costing: { ...bundle.costing, scopes: scopesNow, paymentTerms: termsNow }, summary, wps: wpsView, base: bundle.context.currency, baseId: bundle.context.currencyId, changes,
      editedIds: [...new Set(updateIds)], removedIds: action === 'update' ? versionRemoved : [], duplicate, history, expiryDate
    });
    setSaving(action); setSaveError(''); setDuplicateError(''); setToast(null);
    saveVersion(payload)
      .then((r) => {
        ensureBoq(r && r.estimate_id, r);
        if (action === 'duplicate') {
          setSaving(''); setDuplicateOpen(false);
          openEstimateAfterReload(r.estimate_id);                     // the widget reopens on the new quotation
          setToast({ tone: 'success', text: VERSION_MSG.duplicated(r.quote_no) });
          saveViewAndReload({ view, panel, versionId: r.estimate_id, displayCode }, 3000);
          return;
        }
        setSaveChoiceOpen(false);
        const name = r.version || (action === 'create' ? 'V.' + (maxNo + 1) : versionNameOf(version));
        succeed(action === 'create' ? VERSION_MSG.created(name) : VERSION_MSG.updated(name), action === 'create' ? r.estimate_id : version.id);
      })
      .catch((err) => fail('version ' + action, err, action === 'duplicate' ? VERSION_MSG.duplicateFailed : err && err.code === 'DECLINED' ? VERSION_MSG.declined : err && err.code === 'APPROVED' ? VERSION_MSG.approved
        : err && err.code === 'EXPIRY_REQUIRED' ? VERSION_MSG.expiryRequired : err && err.code === 'EXPIRY_PAST' ? VERSION_MSG.expiryPast : VERSION_MSG.failed));
  }, [saving, bundle, wpsView, wps, version, versionApproved, milestonesInvalid, alertMilestones, summary, changes, versionEdits, versionRemoved, versionDrafts, renamedPackages, scopeChanged, scopesNow, originalScopes, scopeEdits, milestonesChanged, originalTerms, termsNow, succeed, fail, ensureBoq, view, panel, versionId, displayCode]);
  // Update Changes asks first: update the current quote, or save as a new version.
  const versionDeclined = !!bundle && bundle.costing.quotes.some((q) => q.versionId === versionId && isDeclinedStatus(q.status));
  const saveChanges = useCallback(() => {
    if (!changes.action || saving) return;
    if (versionDeclined) { setSaveError(VERSION_MSG.declined); return; }   // a declined version cannot be changed
    if (versionApproved) { setSaveError(VERSION_MSG.approved); return; }   // an approved version is read-only
    if (milestonesInvalid) { alertMilestones(); return; }
    if (wpsView && incompleteLines(wpsView.lines.filter((l) => l.isNew || versionEdits[l.id])).length) { setSaveError(VERSION_MSG.incomplete); return; }
    setSaveError(''); setSaveChoiceOpen(true);
  }, [changes.action, saving, wpsView, versionEdits, versionDeclined, versionApproved, milestonesInvalid, alertMilestones]);
  const closeSaveChoice = useCallback(() => { if (saving !== 'create' && saving !== 'update') setSaveChoiceOpen(false); }, [saving]);
  const confirmSave = useCallback((action, options) => runSave(action, undefined, options), [runSave]);
  const openDuplicate = useCallback(() => { setDuplicateError(''); setDuplicateOpen(true); }, []);
  const closeDuplicate = useCallback(() => { if (saving !== 'duplicate') setDuplicateOpen(false); }, [saving]);
  const createDuplicate = useCallback(({ expiry_date: expiryDate, ...fields }) => runSave('duplicate', fields, { expiryDate }), [runSave]);

  // ---- Quote status (Version history dropdown) → Widget.createupdateestimate, action "status" ----
  const changeQuoteStatus = useCallback((quote, status, customerPo) => {
    if (statusBusy || saving) return;
    setStatusBusy(quote.versionId);
    // Quote Submitted / Approve / Accept need saved line items on that version (Creator checks it too: code NO_LINES)
    const vid = String(quote.versionId);
    const savedLines = !isApprovedStatus(status) && !/submit/i.test(String(status || '')) ? Promise.resolve(1)
      : vid === String(versionId) && wps ? Promise.resolve((wps.lines || []).length)
        : getWorkPackages(vid).then((w) => ((w && w.lines) || []).length, () => 1);   // unreadable → let Creator decide
    savedLines.then((n) => {
      if (n > 0) return true;
      const e = new Error('NO_LINES'); e.code = 'NO_LINES'; throw e;
    })
    .then(() => saveVersion({ estimate: { action: 'status', estimate_id: String(quote.versionId), status, version_hint: quote.quoteNumber, ...(customerPo ? { customer_po_no: String(customerPo) } : {}) } }))
      .then((r) => {
        ensureBoq(String(quote.versionId), r);   // accepted / declined versions change the BOQ statuses
        // Show the new status everywhere at once (version list + dropdown); the refresh below re-reads it from Creator.
        const projectId = r && r.project_id ? String(r.project_id) : '';   // Project created from the approved version
        setRaw((cur) => (cur ? { ...cur, costing: { ...cur.costing, quotes: cur.costing.quotes.map((x) => (x.versionId === quote.versionId ? { ...x, status, statusUpdatedAt: new Date().toISOString(), ...(projectId ? { projectId } : {}) } : x)) } } : cur));
        setStatusBusy(''); succeed('Quote status updated to ' + status + '.', quote.versionId);
        if (projectId && isApprovedStatus(status)) setApprovedPrompt({ open: true, projectId, versionName: quote.quoteNumber });
      })
      .catch((err) => {
        console.error('[cost-analysis] quote status update failed', { quote: quote.quoteNumber, status, code: err && err.code, response: err && err.response, error: err });
        setStatusBusy('');
        const code = err && err.code;
        setToast({ tone: 'error', text: code === 'ALREADY_APPROVED' ? VERSION_MSG.alreadyApproved : code === 'LOCKED' ? VERSION_MSG.locked : code === 'BOOKS_FAILED' ? VERSION_MSG.booksFailed : code === 'PO_REQUIRED' ? 'Enter the Customer PO Number to approve this version.' : code === 'NO_LINES' ? 'This version has no line items. Add and save line items before submitting or accepting it.' : VERSION_MSG.failed });
        setTimeout(() => setToast((t) => (t && t.tone === 'error' ? null : t)), 3000);
      });
  }, [statusBusy, saving, succeed, ensureBoq, versionId, wps]);

  // ---- BOQ CSV of a version: Pricing (selling prices + Subtotal / VAT / Grand Total, as the quote) or Non-pricing ----
  // Any version row: the selected one uses its lines on screen; another version's lines are read from Creator first.
  const downloadBoq = useCallback((forId, priced) => {
    const vid = typeof forId === 'string' || typeof forId === 'number' ? String(forId) : String(versionId);   // a click event → selected version
    const ref = (bundle && bundle.deal && (bundle.deal.title || bundle.deal.id)) || 'Quote';
    const vLabel = versionLabelOf(bundle.costing.versions.find((v) => String(v.id) === vid));
    const name = ((priced ? 'BOQ Pricing ' : 'BOQ Non-pricing ') + ref + ' ' + vLabel).replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.csv';
    const opts = { priced: !!priced, currency: money.code, conv: money.conv, decimals: decimalsOf(money.code), taxRate, deal: ref, version: vLabel };
    if (vid === String(versionId)) { if (!wpsView) throw new Error('Lines are still loading'); saveBlob(buildBoqCsv(wpsView, opts), name); return undefined; }
    return getWorkPackages(vid).then((w) => {
      if (!w || !(w.lines || []).length) throw new Error('This version has no line items');
      saveBlob(buildBoqCsv(w, opts), name);
    });
  }, [wpsView, bundle, versionId, money, taxRate]);

  // ---- Technical Proposal: PDF of every item per AV package + each item's Spec Sheet / Certifications, in one ZIP ----
  const downloadTechnical = useCallback(async (forId) => {
    const vid = String(forId || versionId);
    const w = vid === String(versionId) && wpsView ? wpsView : await getWorkPackages(vid);
    if (!w || !(w.lines || []).length) throw new Error('This version has no line items');
    const { deal, costing } = bundle;
    const versionLabel = versionNameOf(costing.versions.find((v) => String(v.id) === vid)) || 'Quotation';
    const packages = (w.workPackages || []).map((p) => ({ ...p, lines: w.lines.filter((l) => l.workPackageId === p.id) })).filter((p) => p.lines.length);
    const files = []; const byKey = new Map(); const used = new Set();
    const pid = (l) => String(l.productId || (l.ids && l.ids.sku) || '');
    for (const l of w.lines) {
      for (const f of DOC_FIELDS) {
        const key = pid(l) + '|' + f.field;
        if (!pid(l) || !docName(l[f.key]) || byKey.has(key)) continue;
        byKey.set(key, null);
        try {
          const r = await getProductFile(pid(l), f.field);
          if (!r || r.status !== 'success' || !r.content) throw new Error((r && r.message) || 'unavailable');
          let name = f.folder + '/' + docName(r.name || l[f.key]).replace(/[\\/:*?"<>|]+/g, ' ');
          for (let n = 2; used.has(name); n += 1) name = name.replace(/(\.[^./]*)?$/, (ext) => ' (' + n + ')' + (ext || ''));
          used.add(name); byKey.set(key, name.split('/').pop());
          files.push({ name, data: base64Bytes(r.content) });
        } catch (e) { console.warn('[cost-analysis] technical proposal: document unavailable', { product: pid(l), field: f.field, e }); }
      }
    }
    const docs = (l) => DOC_FIELDS.filter((f) => docName(l[f.key])).map((f) => ({ label: f.label, name: byKey.get(pid(l) + '|' + f.field) || docName(l[f.key]) + ' (not available)' }));
    const pdf = buildTechnicalPdf({ title: deal.title, client: deal.accountName, versionLabel, packages, docs });
    const base = ('Technical Proposal ' + (deal.title || '') + ' ' + versionLabel).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!files.length) { saveBlob(pdf, base + '.pdf'); return; }
    const pdfBytes = new Uint8Array(await pdf.arrayBuffer());
    saveBlob(buildZip([{ name: base + '.pdf', data: pdfBytes }, ...files]), base + '.zip');
  }, [bundle, versionId, wpsView]);

  // ---- Quotation PDF (prototype layout), in the selected display currency ----
  const downloadQuote = useCallback(async (quote) => {
    const { deal, costing } = bundle;
    let w = quote.versionId === versionId && wps ? wps : null;
    if (!w) {
      try { w = await getWorkPackages(quote.versionId); }
      catch (e) { console.error('[cost-analysis] quotation lines unavailable', e && e.code, e); throw new Error(WP_UNAVAILABLE); }
    }
    const base = quote.versionId === versionId && wpsView ? wpsView.lines : [...w.lines, ...(drafts[quote.versionId] || [])];
    const lines = base.map((l) => ({ ...l, unitPrice: money.conv(l.unitPrice) }));
    const isOpened = quote.versionId === costing.currentVersionId;   // milestones / scopes belong to the opened Estimate
    // Terms & Conditions on the quote = that version's Terms and Conditions record (Widget.terms), same numbering as the T&C tab;
    // if it cannot be read, the Estimate's Terms and Conditions field is used as before.
    let scopes = isOpened ? costing.scopes || [] : [];
    try {
      const t = await getTerms(quote.versionId, 'get');
      const doc = fromReply(t);
      if (doc.secs.length || doc.intro || doc.notes) {
        const text = combinedText(doc, isOpened ? payInline(costing, summary) : '');
        const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const html = text.split('\n').map((ln) => '<p>' + esc(ln) + '</p>').join('');
        scopes = [...scopes.filter((x) => x.key !== 'terms'), { key: 'terms', title: 'Terms and Conditions', html }];
      }
    } catch (e) { console.warn('[cost-analysis] quote PDF: Terms and Conditions record unavailable, using the Estimate field', e); }
    const blob = buildQuotePdf({
      deal, costing, quote, currency: money.code, company: COMPANY_PROFILE,
      versionLabel: versionLabelOf(costing.versions.find((v) => v.id === quote.versionId)),
      workPackages: w.workPackages, lines,
      quoteTotal: money.conv(quote.total), taxRate,
      paymentTerms: isOpened ? milestoneRows(costing.paymentTerms, summary.total.grand).rows.map((t) => ({ ...t, amount: money.conv(t.amount) })) : [],
      scopes
    });
    saveBlob(blob, quoteFileName(quote, deal));
  }, [bundle, versionId, wps, wpsView, drafts, money, taxRate, summary]);

  // Generate Quote: the quotation PDF for a version that has no saved quote yet (same layout as Download).
  const generateQuote = useCallback(() => downloadQuote({
    versionId, quoteNumber: versionLabelOf(bundle.costing.versions.find((v) => v.id === versionId)) || 'Quotation',
    total: summary ? summary.total.price : 0, createdAt: new Date().toISOString(), status: ''
  }), [downloadQuote, versionId, bundle, summary]);

  // Pop-ups stay mounted briefly after closing so they can animate out.
  const [saveChoiceShown, saveChoiceLeaving] = useExit(saveChoiceOpen);
  const [duplicateShown, duplicateLeaving] = useExit(duplicateOpen);
  const [historyShown, historyLeaving] = useExit(historyOpen);
  const [stageShown, stageLeaving] = useExit(stageOpen);
  const [approvedShown, approvedLeaving] = useExit(approvedPrompt.open);
  const stayAfterApproval = useCallback(() => setApprovedPrompt((p) => ({ ...p, open: false })), []);

  if (error) return <div className="shell"><p className="note err">Cost analysis could not be loaded. {error}</p></div>;
  if (!bundle) return <div className="shell"><div className="skeleton tall" aria-busy="true" /></div>;

  const { context, costing } = bundle;
  const deal = liveStage && liveStage.key === String(bundle.deal.crmDealId || '') && liveStage.stage !== bundle.deal.stage ? { ...bundle.deal, stage: liveStage.stage } : bundle.deal;
  const dealProjectId = String((costing.quotes.find((q) => isApprovedStatus(q.status) && q.projectId) || {}).projectId || '');   // Project of the deal's approved version
  // Expiry date of the latest version that has one (highest version number): pre-filled for a new version or duplicate.
  const latestExpiry = [...costing.quotes].filter((q) => q.expiryDate).sort((a, b) => (Number(b.version) || 0) - (Number(a.version) || 0) || String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((q) => ({ date: String(q.expiryDate).slice(0, 10), from: versionNameOf(costing.versions.find((v) => v.id === q.versionId) || { version: q.version }) }))[0] || null;
  const overlays = (
    <>
          {saveChoiceShown && (
            <SaveChoiceModal leaving={saveChoiceLeaving} versionName={versionNameOf(version)} nextVersionName={'V.' + (Math.max(0, ...costing.versions.map((v) => Number(v.version) || 0)) + 1)}
              count={changes.count} recommended={changes.action} busy={saving === 'create' || saving === 'update'} error={saveChoiceOpen ? saveError : ''}
              latestExpiry={latestExpiry}
              onClose={closeSaveChoice} onConfirm={confirmSave} />
          )}
          {approvedShown && (
            <ApprovedModal leaving={approvedLeaving} versionName={approvedPrompt.versionName} onStay={stayAfterApproval} onProject={() => backToProject(approvedPrompt.projectId)} />
          )}
          {duplicateShown && (
            <DuplicateModal latestExpiry={latestExpiry} leaving={duplicateLeaving} estimateId={costing.currentVersionId} sourceName={versionNameOf(version)} projectReference={costing.name}
              busy={saving === 'duplicate'} error={duplicateError} onClose={closeDuplicate} onCreate={createDuplicate} />
          )}
          {historyShown && <HistoryDrawer leaving={historyLeaving} versions={costing.versions} onClose={() => setHistoryOpen(false)} />}
          <Toast toast={toast} />
          {stageShown && (
            <StageModal leaving={stageLeaving} estimateId={costing.currentVersionId} current={deal.stage} target={stageTarget} dealTitle={deal.title} options={deal.stageOptions}
              onClose={closeStage} onSaved={stageSaved} />
          )}
    </>
  );
  const proposalsCosting = scopeChanged.length || milestonesChanged ? { ...costing, scopes: scopesNow, paymentTerms: termsNow, readiness: { ...costing.readiness, scope: scopesNow.some((x) => x.key !== 'terms' && hasText(x.html)), milestones: termsNow.length > 0 && msTotal === 100 } } : costing;
  if (Layout) {
    const nextVersionName = 'V.' + (Math.max(0, ...costing.versions.map((v) => Number(v.version) || 0)) + 1);
    const m = {
      context, deal, costing, proposalsCosting, money, setDisplayCode, summary, version, versionId, setVersionId, versionLabel, nextVersionName,
      view, changeView, panel, togglePanel, closePanel, wps: wpsView, wpsError,
      addLine, editLine, patchLine, removeLine, startEdit, cancelEdit, addPackage, removePackage, renamePackage, reorderPackage,
      scope: { resetKey: scopeReset, scopes: scopesNow, changedKeys: scopeChanged, editable: scopeEditable, locked: versionApproved, onChange: editScope, onSave: saveChanges, saving, pending: changes.count },
      changes, saving, saveError, saveChanges, discardChanges, openDuplicate, openStage, openHistory: () => setHistoryOpen(true),
      hasHistory: costing.versions.some((v) => String(v.history || '').trim() !== ''),
      downloadQuote, changeQuoteStatus, statusBusy, generateQuote, downloadBoq, downloadTechnical
    };
    return <MoneyProvider value={money}><DivisionProvider value={divisions}><Layout m={m} />{overlays}</DivisionProvider></MoneyProvider>;
  }
  return (
    <MoneyProvider value={money}>
     <DivisionProvider value={divisions}>
      <div className="app ca">
        <CaHeader context={context} deal={deal} costing={costing} versionId={versionId} onSelectVersion={selectVersion} versionLoading={versionLoading} caId={caId.current} view={view} onView={changeView}
          currency={money.code} onCurrency={setDisplayCode} onHistory={() => setHistoryOpen(true)} hasHistory={costing.versions.some((v) => String(v.history || '').trim() !== '')}
          onBack={fromProject ? () => backToProject(fromProject) : undefined} onHome={goHome}
          onProject={dealProjectId && dealProjectId !== String(fromProject) ? () => backToProject(dealProjectId) : undefined}
          onOpenCostAnalysis={openCostAnalysis} switching={switching} onCountry={changeCountry} countryBusy={countryBusy}
          divisions={divisions} onDivision={versionApproved ? undefined : changeDivision} divisionBusy={divisionBusy} />
        <main className="ca-shell">
          <StageProgress stage={deal.stage} onEdit={openStage} />

          <div hidden={view !== 'summary'} className="ca-stack">
            <CostSummary summary={summary} versionLabel={versionLabel} />
            <MilestonesPanel costing={costing} summary={summary}
              ms={{ terms: termsNow, editable: scopeEditable, locked: versionApproved, changed: milestonesChanged, onChange: editMilestones, onSave: saveChanges, saving, pending: changes.count }} />
            <Proposals
              costing={proposalsCosting} deal={deal} context={context} summary={summary}
              selectedVersionId={versionId} onSelectVersion={selectVersion}
              onDownloadQuote={downloadQuote} onChangeQuoteStatus={changeQuoteStatus} statusBusy={statusBusy} onGenerateQuote={generateQuote} onDownloadBoq={downloadBoq} onDownloadTechnical={downloadTechnical}
              onOpenProject={backToProject} locked={versionApproved} selectedLineCount={wps ? (wps.lines || []).length : null}
            />
          </div>

          {visited.wps && (
            <div hidden={view !== 'wps'} className="ca-stack">
              <WorkPackagesView
                wps={wpsView} summary={summary} versionLabel={versionLabel} error={wpsError}
                onAddLine={addLine} onEditLine={editLine} onPatchLine={patchLine} onRemoveLine={removeLine}
                onStartEdit={startEdit} onCancelEdit={cancelEdit} onAddPackage={addPackage} onRemovePackage={removePackage} onRenamePackage={renamePackage} onReorderPackage={reorderPackage}
                readOnly={versionApproved}
              />
            </div>
          )}
          {view === 'cable' && (
            <div className="ca-stack">
              <DevNotice title="Cable Schedule" text="The new Cable Schedule, including drafting cable runs with Claude from schematics, is still in development. We will let you know as soon as it is ready." />
            </div>
          )}
          {view === 'logistics' && (
            <div className="ca-stack">
              <LogisticsView key={versionId} wps={wpsView} readOnly={versionApproved} estimateId={versionId} />
            </div>
          )}
          {visited.terms && (
            <div hidden={view !== 'terms'} className="ca-stack">
              <DevNotice title="Terms & Conditions" text="This page is new and still in development. Sections come from the Developer Parameters template and Save writes them to this quote's Payment Terms record." />
              <TermsView key={'t' + scopeReset} costing={proposalsCosting} deal={deal} summary={summary} versionLabel={versionLabel} onView={changeView}
                scope={{ scopes: scopesNow, changedKeys: scopeChanged, editable: scopeEditable, locked: versionApproved, onChange: editScope }} />
            </div>
          )}
          {visited.sow && (
            <div hidden={view !== 'sow'} className="ca-stack">
              <DevNotice title="Master Statement of Work" text="The Master SOW is new and still in development. The document is built from this quote and Export PDF / Word work; compiling with Claude and attachments come next." />
              <MasterSowView key={'s' + scopeReset} costing={proposalsCosting} deal={deal} context={context} summary={summary} wps={wpsView} versionLabel={versionLabel} onView={changeView}
                scope={{ resetKey: scopeReset, scopes: scopesNow, changedKeys: scopeChanged, editable: scopeEditable, locked: versionApproved, onChange: editScope, onSave: saveChanges, saving, pending: changes.count }} />
            </div>
          )}
        </main>
        <VersionBar
          versionName={versionNameOf(version)}
          nextVersionName={'V.' + (Math.max(0, ...costing.versions.map((v) => Number(v.version) || 0)) + 1)}
          changes={changes} busy={saving} error={saveError} canDuplicate={!!wpsView}
          onSave={saveChanges} onDiscard={discardChanges} onDuplicate={openDuplicate}
          locked={versionApproved} lockedBy={acceptedQuote && !approvedQuote ? versionNameOf(bundle.costing.versions.find((v) => v.id === acceptedQuote.versionId) || { version: acceptedQuote.version }) : ''} onViewProject={approvedProjectId ? () => backToProject(approvedProjectId) : undefined}
        />
        {overlays}
      </div>
     </DivisionProvider>
    </MoneyProvider>
  );
}
