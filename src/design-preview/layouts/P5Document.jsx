/* PROTOTYPE 5 — "Quote Document": the quote is edited as one document in reading order (like the PDF), with a
   sticky outline on the left and a floating action toolbar. */
import Icon from '../../components/common/Icon.jsx';
import CostSummary from '../../components/summary/CostSummary.jsx';
import Proposals from '../../components/proposals/Proposals.jsx';
import BoqPanel from '../../components/panels/BoqPanel.jsx';
import MilestonesPanel from '../../components/panels/MilestonesPanel.jsx';
import ScopeEditor from '../../components/panels/ScopeEditor.jsx';
import StageProgress from '../../components/deal/StageProgress.jsx';
import { CurrencySwitch, useTotals, SaveActions, NewPackageInline, PackageCard } from './parts.jsx';

const OUTLINE = [['d-head', 'Quotation'], ['d-items', 'Line items'], ['d-totals', 'Totals'], ['d-boq', 'Bill of quantities'], ['d-pay', 'Payment terms'], ['d-scope', 'Scope of work'], ['d-ver', 'Versions']];
const go = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

export default function P5Document({ m }) {
  const totals = useTotals(m);
  return (
    <div className="p5">
      <nav className="p5-outline">
        <small>Outline</small>
        {OUTLINE.map(([id, l]) => <button key={id} type="button" onClick={() => go(id)}>{l}</button>)}
      </nav>
      <article className="p5-doc">
        <section id="d-head" className="p5-head">
          <div><small>QUOTATION</small><h1>{m.deal.title}</h1><p>{m.deal.accountName}</p></div>
          <dl><dt>Version</dt><dd>{m.versionLabel}</dd><dt>Prepared by</dt><dd>{m.deal.owner}</dd><dt>Entity</dt><dd>{m.context.entityName || m.context.entity}</dd></dl>
        </section>
        <div className="p5-pipe"><StageProgress stage={m.deal.stage} onEdit={m.openStage} /></div>
        <section id="d-items" className="p5-sec"><div className="p5-sec-head"><h2>Line items</h2><NewPackageInline m={m} /></div>
          {m.wpsError ? <p className="note info">{m.wpsError}</p> : m.wps && m.wps.workPackages.map((wp, i) => <PackageCard key={wp.id} m={m} wp={wp} index={i} />)}
        </section>
        <section id="d-totals" className="p5-sec"><h2>Totals</h2>
          <div className="p5-totals">{totals.map((k) => <div key={k.key}><span>{k.label}</span><b className={'tone-' + (k.tone || '')}>{k.value}</b></div>)}</div>
          <CostSummary summary={m.summary} versionLabel={m.versionLabel} />
        </section>
        <section id="d-boq" className="p5-sec"><h2>Bill of quantities</h2><BoqPanel costing={m.costing} wps={m.wps} error={m.wpsError} /></section>
        <section id="d-pay" className="p5-sec"><h2>Payment terms</h2><MilestonesPanel costing={m.costing} summary={m.summary} /></section>
        <section id="d-scope" className="p5-sec"><h2>Scope of work</h2><ScopeEditor key={m.scope.resetKey} {...m.scope} /></section>
        <section id="d-ver" className="p5-sec">
          <Proposals costing={m.proposalsCosting} deal={m.deal} context={m.context} summary={m.summary} versionLabel={m.versionLabel}
            selectedVersionId={m.versionId} onSelectVersion={m.setVersionId} panel={m.panel} onTogglePanel={m.togglePanel}
            onDownloadQuote={m.downloadQuote} onChangeQuoteStatus={m.changeQuoteStatus} statusBusy={m.statusBusy} onGenerateQuote={m.generateQuote} onDownloadBoq={m.downloadBoq} />
        </section>
      </article>
      <div className="p5-dock">
        <CurrencySwitch m={m} className="p5-ccy" />
        <button type="button" className="px-btn ghost" onClick={m.openHistory}><Icon name="history" size={14} />History</button>
        <SaveActions m={m} />
      </div>
    </div>
  );
}
