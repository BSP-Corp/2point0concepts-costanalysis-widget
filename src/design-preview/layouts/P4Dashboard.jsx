/* PROTOTYPE 4 — "Command Center": wide working area with section tabs, plus a sticky right rail that always shows
   the deal, pipeline, live totals and the save actions. */
import { useState } from 'react';
import Icon from '../../components/common/Icon.jsx';
import CostSummary from '../../components/summary/CostSummary.jsx';
import Proposals from '../../components/proposals/Proposals.jsx';
import BoqPanel from '../../components/panels/BoqPanel.jsx';
import MilestonesPanel from '../../components/panels/MilestonesPanel.jsx';
import ScopeEditor from '../../components/panels/ScopeEditor.jsx';
import { CurrencySwitch, useTotals, StageList, SaveActions, NewPackageInline, PackageCard } from './parts.jsx';

const SECTIONS = [['packages', 'Work Packages'], ['boq', 'BOQ'], ['summary', 'Cost Summary'], ['payment', 'Payment'], ['scope', 'Scope'], ['quote', 'Quote & Versions']];

export default function P4Dashboard({ m }) {
  const [sec, setSec] = useState('packages');
  const totals = useTotals(m);
  return (
    <div className="p4">
      <header className="p4-top">
        <h1>Cost Analysis</h1>
        <nav className="p4-tabs">{SECTIONS.map(([k, l]) => <button key={k} type="button" className={sec === k ? 'on' : ''} onClick={() => setSec(k)}>{l}</button>)}</nav>
        <CurrencySwitch m={m} className="p4-ccy" />
      </header>
      <div className="p4-body">
        <main className="p4-main">
          {sec === 'packages' && (
            <>
              <div className="p4-bar"><b>AV packages</b><NewPackageInline m={m} /></div>
              {m.wpsError ? <p className="note info">{m.wpsError}</p> : m.wps && m.wps.workPackages.map((wp, i) => <PackageCard key={wp.id} m={m} wp={wp} index={i} />)}
            </>
          )}
          {sec === 'boq' && <div className="p4-card"><BoqPanel costing={m.costing} wps={m.wps} error={m.wpsError} /></div>}
          {sec === 'summary' && <CostSummary summary={m.summary} versionLabel={m.versionLabel} />}
          {sec === 'payment' && <div className="p4-card"><MilestonesPanel costing={m.costing} summary={m.summary} /></div>}
          {sec === 'scope' && <div className="p4-card"><ScopeEditor key={m.scope.resetKey} {...m.scope} /></div>}
          {sec === 'quote' && (
            <Proposals costing={m.proposalsCosting} deal={m.deal} context={m.context} summary={m.summary} versionLabel={m.versionLabel}
              selectedVersionId={m.versionId} onSelectVersion={m.setVersionId} panel={m.panel} onTogglePanel={m.togglePanel}
              onDownloadQuote={m.downloadQuote} onChangeQuoteStatus={m.changeQuoteStatus} statusBusy={m.statusBusy} onGenerateQuote={m.generateQuote} onDownloadBoq={m.downloadBoq} />
          )}
        </main>
        <aside className="p4-rail">
          <div className="p4-rail-card">
            <small>Deal</small><b>{m.deal.title}</b><span>{m.deal.accountName}</span><span>Owner: {m.deal.owner}</span>
            <span className="p4-ver">{m.versionLabel}</span>
          </div>
          <div className="p4-rail-card"><small>Totals</small>{totals.map((k) => <div key={k.key} className="p4-tot"><span>{k.label}</span><b className={'tone-' + (k.tone || '')}>{k.value}</b></div>)}</div>
          <div className="p4-rail-card"><SaveActions m={m} vertical /></div>
          <div className="p4-rail-card"><small>Pipeline</small><StageList m={m} /></div>
          <button type="button" className="px-btn wide" onClick={m.openHistory}><Icon name="history" size={14} />Quote History</button>
        </aside>
      </div>
    </div>
  );
}
