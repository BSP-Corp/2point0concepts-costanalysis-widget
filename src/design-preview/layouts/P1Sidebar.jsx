/* PROTOTYPE 1 — "Workspace": left sidebar navigation (deal, pipeline, pages, currency, history), one page at a time on the right. */
import { useState } from 'react';
import Icon from '../../components/common/Icon.jsx';
import CostSummary from '../../components/summary/CostSummary.jsx';
import Proposals from '../../components/proposals/Proposals.jsx';
import BoqPanel from '../../components/panels/BoqPanel.jsx';
import MilestonesPanel from '../../components/panels/MilestonesPanel.jsx';
import ScopeEditor from '../../components/panels/ScopeEditor.jsx';
import { CurrencySwitch, useTotals, StageList, SaveActions, NewPackageInline, PackageCard, stageIndex } from './parts.jsx';
import { CRM_STAGES } from '../../config/constants.js';

const PAGES = [
  { key: 'overview', label: 'Overview', icon: 'summary' },
  { key: 'packages', label: 'Work Packages', icon: 'layers' },
  { key: 'boq', label: 'BOQ', icon: 'file' },
  { key: 'payment', label: 'Payment Terms', icon: 'wallet' },
  { key: 'scope', label: 'Scope of Work', icon: 'edit' },
  { key: 'quote', label: 'Quote & Versions', icon: 'history' }
];

export default function P1Sidebar({ m }) {
  const [page, setPage] = useState('overview');
  const totals = useTotals(m);
  const stage = CRM_STAGES[stageIndex(m.deal.stage)];
  return (
    <div className="p1">
      <aside className="p1-side">
        <div className="p1-brand"><span className="p1-logo">CA</span><div><b>Cost Analysis</b><small>{m.context.entity} · {m.versionLabel}</small></div></div>
        <div className="p1-deal">
          <small>Active deal</small>
          <b title={m.deal.title}>{m.deal.title}</b>
          <span>{m.deal.owner}</span>
          <button type="button" className="p1-stage" style={{ '--sc': stage ? stage.bar : '#94a3b8' }} onClick={() => m.openStage(null)}>{m.deal.stage || 'No stage'}</button>
        </div>
        <nav className="p1-nav">
          {PAGES.map((p) => (
            <button key={p.key} type="button" className={page === p.key ? 'on' : ''} onClick={() => setPage(p.key)}><Icon name={p.icon} size={16} />{p.label}</button>
          ))}
        </nav>
        <div className="p1-side-foot">
          <CurrencySwitch m={m} className="p1-ccy" />
          <button type="button" className="p1-link" onClick={m.openHistory}><Icon name="history" size={15} />Quote History{m.hasHistory && <i className="p1-dot" />}</button>
          <div className="p1-user"><Icon name="user" size={14} />{m.context.user.name}</div>
        </div>
      </aside>
      <main className="p1-main">
        <header className="p1-head">
          <div><h1>{PAGES.find((p) => p.key === page).label}</h1><p>{m.deal.accountName || m.deal.title}</p></div>
          <SaveActions m={m} />
        </header>
        {page === 'overview' && (
          <>
            <div className="p1-kpis">{totals.map((k) => <div key={k.key} className={'p1-kpi ' + k.key + ' tone-' + (k.tone || '')}><span>{k.label}</span><b>{k.value}</b></div>)}</div>
            <section className="p1-card"><h2>Deal pipeline</h2><StageList m={m} /></section>
            <CostSummary summary={m.summary} versionLabel={m.versionLabel} />
          </>
        )}
        {page === 'packages' && (
          <>
            <div className="p1-toolbar"><span>{m.wps ? m.wps.workPackages.length + ' AV packages · ' + m.wps.lines.length + ' cost line items' : 'Loading…'}</span><NewPackageInline m={m} /></div>
            {m.wpsError ? <p className="note info">{m.wpsError}</p> : m.wps && m.wps.workPackages.map((wp, i) => <PackageCard key={wp.id} m={m} wp={wp} index={i} />)}
          </>
        )}
        {page === 'boq' && <section className="p1-card"><BoqPanel costing={m.costing} wps={m.wps} error={m.wpsError} /></section>}
        {page === 'payment' && <section className="p1-card"><MilestonesPanel costing={m.costing} summary={m.summary} /></section>}
        {page === 'scope' && <section className="p1-card"><ScopeEditor key={m.scope.resetKey} {...m.scope} /></section>}
        {page === 'quote' && (
          <Proposals costing={m.proposalsCosting} deal={m.deal} context={m.context} summary={m.summary} versionLabel={m.versionLabel}
            selectedVersionId={m.versionId} onSelectVersion={m.setVersionId} panel={m.panel} onTogglePanel={m.togglePanel}
            onDownloadQuote={m.downloadQuote} onChangeQuoteStatus={m.changeQuoteStatus} statusBusy={m.statusBusy} onGenerateQuote={m.generateQuote} onDownloadBoq={m.downloadBoq} />
        )}
      </main>
    </div>
  );
}
