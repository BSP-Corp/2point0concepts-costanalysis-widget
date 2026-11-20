/* PROTOTYPE 3 — "Guided Quote": a step-by-step flow — Deal → Work Packages → BOQ → Payment & Scope → Review & Save. */
import { useState } from 'react';
import Icon from '../../components/common/Icon.jsx';
import CostSummary from '../../components/summary/CostSummary.jsx';
import Proposals from '../../components/proposals/Proposals.jsx';
import BoqPanel from '../../components/panels/BoqPanel.jsx';
import MilestonesPanel from '../../components/panels/MilestonesPanel.jsx';
import ScopeEditor from '../../components/panels/ScopeEditor.jsx';
import DealHeader from '../../components/deal/DealHeader.jsx';
import StageProgress from '../../components/deal/StageProgress.jsx';
import { CurrencySwitch, useTotals, SaveActions, NewPackageInline, PackageCard } from './parts.jsx';

const STEPS = ['Deal', 'Work Packages', 'BOQ', 'Payment & Scope', 'Review & Save'];

export default function P3Wizard({ m }) {
  const [step, setStep] = useState(0);
  const totals = useTotals(m);
  return (
    <div className="p3">
      <header className="p3-top">
        <div><small>Quotation builder</small><h1>{m.deal.title}</h1></div>
        <div className="p3-top-right"><CurrencySwitch m={m} className="p3-ccy" /><button type="button" className="px-btn ghost" onClick={m.openHistory}><Icon name="history" size={14} />History</button></div>
      </header>
      <ol className="p3-steps">
        {STEPS.map((s, i) => (
          <li key={s} className={(i < step ? 'done' : '') + (i === step ? ' on' : '')}>
            <button type="button" onClick={() => setStep(i)}><span>{i < step ? '✓' : i + 1}</span>{s}</button>
          </li>
        ))}
      </ol>
      <div className="p3-mini">{totals.map((k) => <span key={k.key}>{k.label} <b>{k.value}</b></span>)}</div>
      <main className="p3-stage">
        {step === 0 && (<><DealHeader deal={m.deal} /><div className="p3-card"><h2>Pipeline</h2><StageProgress stage={m.deal.stage} onEdit={m.openStage} /></div></>)}
        {step === 1 && (
          <>
            <div className="p3-row"><p>Add AV packages and their cost line items. Every lookup, SKU, model and warranty works as in the widget.</p><NewPackageInline m={m} /></div>
            {m.wpsError ? <p className="note info">{m.wpsError}</p> : m.wps && m.wps.workPackages.map((wp, i) => <PackageCard key={wp.id} m={m} wp={wp} index={i} />)}
          </>
        )}
        {step === 2 && <div className="p3-card"><h2>Consolidated bill of quantities</h2><BoqPanel costing={m.costing} wps={m.wps} error={m.wpsError} /></div>}
        {step === 3 && (<><div className="p3-card"><h2>Payment milestones</h2><MilestonesPanel costing={m.costing} summary={m.summary} /></div><div className="p3-card"><h2>Scope of work</h2><ScopeEditor key={m.scope.resetKey} {...m.scope} /></div></>)}
        {step === 4 && (
          <>
            <CostSummary summary={m.summary} versionLabel={m.versionLabel} />
            <Proposals costing={m.proposalsCosting} deal={m.deal} context={m.context} summary={m.summary} versionLabel={m.versionLabel}
              selectedVersionId={m.versionId} onSelectVersion={m.setVersionId} panel={m.panel} onTogglePanel={m.togglePanel}
              onDownloadQuote={m.downloadQuote} onChangeQuoteStatus={m.changeQuoteStatus} statusBusy={m.statusBusy} onGenerateQuote={m.generateQuote} onDownloadBoq={m.downloadBoq} />
          </>
        )}
      </main>
      <footer className="p3-foot">
        <button type="button" className="px-btn ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>← Back</button>
        <SaveActions m={m} />
        <button type="button" className="px-btn primary" disabled={step === STEPS.length - 1} onClick={() => setStep((s) => s + 1)}>Next: {STEPS[Math.min(step + 1, STEPS.length - 1)]} →</button>
      </footer>
    </div>
  );
}
