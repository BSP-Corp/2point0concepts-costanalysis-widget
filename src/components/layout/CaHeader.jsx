import Icon from '../common/Icon.jsx';
import PopSelect from '../common/PopSelect.jsx';
import { memo, useEffect, useRef, useState } from 'react';
import { listCostAnalyses } from '../../api/records.js';
import { CURRENCIES, currenciesFor, useMoney } from '../../lib/money.js';
import { date } from '../../lib/format.js';
import { versionNameOf } from '../../lib/versions.js';
import { openCrmDeal } from '../../api/source.js';
import logo from '../../assets/logo.png';

export const TABS = [
  { key: 'summary', label: 'Summary & Payment Terms' },
  { key: 'wps', label: 'Work Packages' },
  { key: 'cable', label: 'Cable Schedule' },
  { key: 'logistics', label: 'Logistics' },
  { key: 'terms', label: 'Terms & Conditions' },
  { key: 'sow', label: 'Master SOW' }
];
const initials = (name) => String(name || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/* Cost Analysis header (ops-app-ux DealHeader): logo · title · deal owner · deal · quote version · History · View deal in CRM,
   the quote's country (read-only), then the six views and the display currency. Home / Back / Project keep their Creator navigation. */
function CaHeader({ context, deal, costing, versionId, onSelectVersion, view, onView, currency, onCurrency, onHistory, hasHistory, onBack, onHome, onProject, onOpenCostAnalysis, switching, caId, versionLoading, divisions, onDivision, divisionBusy }) {
  const currentId = String(caId || costing.currentVersionId || versionId);
  const [cas, setCas] = useState(null);   // null = loading
  // Every cost analysis opened in this session (starting with the one the page was opened with) stays in the list,
  // even when Estimate_Report does not show it, so the user can always switch back.
  const seen = useRef(new Map());
  if (!seen.current.has(currentId)) seen.current.set(currentId, deal.title || currentId);
  // List from Widget.get_cost_analysis (context.costAnalyses: every deal's latest version, read on the server);
  // older function versions without it fall back to reading Estimate_Report from the widget.
  useEffect(() => {
    if (Array.isArray(context.costAnalyses) && context.costAnalyses.length) { setCas(context.costAnalyses.map((o) => ({ value: String(o.value), label: o.label }))); return; }
    listCostAnalyses().then(setCas, (e) => { console.warn('[cost-analysis] cost analyses list', e); setCas([]); });
  }, [context.costAnalyses]);
  const money = useMoney();
  const fx = context.fx;
  const fxTitle = 'Base currency ' + money.base + (money.rateText ? ' · ' + money.rateText : '') + ' · Official USD pegs (AED 3.6725, SAR 3.75).'
    + (fx && fx.asOf ? ' Rates of ' + date(fx.asOf) + '.' : '') + (fx && fx.stale ? ' Rates are older than 3 days.' : '')
    + (fx && fx.missing && fx.missing.length ? ' No rate for: ' + fx.missing.join(', ') + ' (shown unconverted).' : '');
  const ini = initials(deal.owner);
  const qc = (context.countries || []).find((c) => String(c.id) === String(context.estimateCountryId || context.countryId || ''));
  const countryLabel = (qc && (qc.name || qc.code)) || context.entityName || context.entity || '—';
  return (
    <header className="ca-head">
      <div className="ca-head-row">
        <button type="button" className="ca-logo" onClick={onHome} disabled={!onHome} title="Home · Projects" aria-label="2.0 Concepts home — Projects"><img src={logo} alt="" /></button>
        <h1>Cost Analysis</h1>
        <div className="ca-head-meta">
          <span className="ca-owner" title="Deal owner"><span className="ca-avatar" aria-hidden="true">{ini || <Icon name="user" size={14} />}</span>{deal.owner || 'Not assigned'}</span>
          <span className="ca-chip ca-deal" title={'Cost analysis · CRM deal' + (deal.accountName ? ' · ' + deal.accountName : '')}>
            <PopSelect label="Cost analysis" className="ca-ver-trigger" disabled={switching} minWidth={520} maxWidth={640} value={currentId} valueLabel={switching ? 'Opening…' : deal.title} loading={cas === null}
              options={[...[...seen.current].filter(([id]) => !(cas || []).some((o) => o.value === id)).map(([value, label]) => ({ value, label })), ...(cas || [])]}
              onChange={(id) => id !== currentId && onOpenCostAnalysis && onOpenCostAnalysis(id)} />
          </span>
          <span className="ca-chip ca-ver">
            <PopSelect label="Quote version" className="ca-ver-trigger" minWidth={240} value={versionLoading ? "" : versionId} disabled={!!versionLoading}
              valueLabel={versionLoading ? 'Opening…' : undefined}
              options={costing.versions.map((v) => ({ value: v.id, label: versionNameOf(v) }))} onChange={onSelectVersion} />
          </span>
        </div>
        <div className="ca-head-acts">
          {onHome && <button type="button" className="ca-btn" onClick={onHome} title="Home · Projects dashboard"><Icon name="home" size={14} />Home</button>}
          {onBack && <button type="button" className="ca-btn" onClick={onBack} title="Back to the project"><Icon name="back" size={14} />Back</button>}
          {onProject && <button type="button" className="ca-btn" onClick={onProject} title="Open the project of the approved version"><Icon name="layers" size={14} />Project</button>}
          <button type="button" className="ca-btn" onClick={onHistory} title="Quote History"><Icon name="history" size={15} />History{hasHistory && <span className="ca-dot-amber" aria-hidden="true" />}</button>
          {/^\d+$/.test(String(deal.crmDealId || '')) && (
            <button type="button" className="ca-btn" onClick={() => openCrmDeal(deal.crmDealId)} title="Open this deal in Zoho CRM (new tab)">
              <span className="ca-dot-green" title="Synced with CRM" />View deal in CRM<Icon name="arrowUpRight" size={14} />
            </button>
          )}
        </div>
      </div>
      <div className="ca-head-row2">
        {/* Division: the quote's Division (Estimate.Division, first from the CRM deal); a change is saved on the quote at once */}
        {divisions && divisions.options.length > 0 ? (
          <span className="ca-chip ca-division-pick" title="Quote division (from the deal). New line items start with it.">
            <span className="ca-ccy-lbl">Division</span>
            <PopSelect label="Division" className="ca-ver-trigger" minWidth={200} disabled={!!divisionBusy || !onDivision}
              value={String(divisions.defaultId || '')} valueLabel={divisionBusy ? 'Saving…' : undefined} placeholder="Select division"
              options={divisions.options.map((d) => ({ value: String(d.id), label: d.name || d.code }))}
              onChange={(id) => String(id) !== String(divisions.defaultId || '') && onDivision && onDivision(String(id))} />
          </span>
        ) : <span aria-hidden="true" />}
        <div className="ca-tabs" role="tablist" aria-label="Cost analysis views">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={view === t.key} className={'ca-tab' + (view === t.key ? ' on' : '')} onClick={() => onView(t.key)}>{t.label}</button>
          ))}
        </div>
        <div className="ca-ccy-wrap">
          {/* Country: read-only, from the quote (Estimate.Country), else the deal's entity */}
          <span className="ca-country-info" title="Quote country (from the deal)"><span className="ca-ccy-lbl">Country</span><b>{countryLabel}</b></span>
          <div className="ca-ccy" role="group" aria-label="Display currency" title={fxTitle}>
            {currenciesFor(money.base).map((c) => (
              <button key={c.code} type="button" aria-pressed={currency === c.code} title={c.name} className={currency === c.code ? 'on' : ''} onClick={() => onCurrency(c.code)}>{c.label}</button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
export default memo(CaHeader);
