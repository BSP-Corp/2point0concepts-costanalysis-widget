/* PROTOTYPE 2 — "Master–Detail": AV packages listed on the left; the selected package is edited on the right.
   Quote-level views (summary, BOQ, payment, scope, versions) open as tabs above the detail. */
import { useEffect, useState } from 'react';
import Icon from '../../components/common/Icon.jsx';
import CostSummary from '../../components/summary/CostSummary.jsx';
import Proposals from '../../components/proposals/Proposals.jsx';
import BoqPanel from '../../components/panels/BoqPanel.jsx';
import MilestonesPanel from '../../components/panels/MilestonesPanel.jsx';
import ScopeEditor from '../../components/panels/ScopeEditor.jsx';
import StageProgress from '../../components/deal/StageProgress.jsx';
import { CurrencySwitch, useTotals, SaveActions, NewPackageInline, PackageCard, packageTotals } from './parts.jsx';

const TABS = [['package', 'Package detail'], ['summary', 'Summary'], ['boq', 'BOQ'], ['payment', 'Payment'], ['scope', 'Scope'], ['quote', 'Versions']];

export default function P2MasterDetail({ m }) {
  const pkgs = m.wps ? m.wps.workPackages : [];
  const [sel, setSel] = useState(null);
  const [tab, setTab] = useState('package');
  useEffect(() => { if (pkgs.length && !pkgs.some((w) => w.id === sel)) setSel(pkgs[0].id); }, [pkgs, sel]);
  const current = pkgs.find((w) => w.id === sel);
  const totals = useTotals(m);
  return (
    <div className="p2">
      <header className="p2-top">
        <div className="p2-title"><h1>{m.deal.title}</h1><span>{m.deal.accountName} · {m.versionLabel} · {m.deal.owner}</span></div>
        <div className="p2-top-tools"><CurrencySwitch m={m} className="p2-ccy" /><button type="button" className="px-btn" onClick={m.openHistory}><Icon name="history" size={14} />History</button></div>
      </header>
      <div className="p2-pipe"><StageProgress stage={m.deal.stage} onEdit={m.openStage} /></div>
      <div className="p2-totals">{totals.map((k) => <div key={k.key}><span>{k.label}</span><b className={'tone-' + (k.tone || '')}>{k.value}</b></div>)}<SaveActions m={m} /></div>
      <div className="p2-body">
        <aside className="p2-list">
          <div className="p2-list-head"><b>AV packages</b><span>{pkgs.length}</span></div>
          {pkgs.map((wp) => {
            const t = packageTotals(m, wp);
            return (
              <button key={wp.id} type="button" className={'p2-item' + (wp.id === sel && tab === 'package' ? ' on' : '')} onClick={() => { setSel(wp.id); setTab('package'); }}>
                <span className="p2-code">{wp.code}</span>
                <span className="p2-name">{wp.name}</span>
                <span className="p2-meta">{t.count} line{t.count === 1 ? '' : 's'} · {m.money.fmt(t.price)}</span>
              </button>
            );
          })}
          <div className="p2-list-foot"><NewPackageInline m={m} label="New package" /></div>
        </aside>
        <section className="p2-detail">
          <div className="p2-tabs">{TABS.map(([k, label]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}</div>
          {tab === 'package' && (m.wpsError ? <p className="note info">{m.wpsError}</p> : current ? <PackageCard m={m} wp={current} index={pkgs.indexOf(current)} /> : <p className="muted">Loading…</p>)}
          {tab === 'summary' && <CostSummary summary={m.summary} versionLabel={m.versionLabel} />}
          {tab === 'boq' && <div className="p2-pane"><BoqPanel costing={m.costing} wps={m.wps} error={m.wpsError} /></div>}
          {tab === 'payment' && <div className="p2-pane"><MilestonesPanel costing={m.costing} summary={m.summary} /></div>}
          {tab === 'scope' && <div className="p2-pane"><ScopeEditor key={m.scope.resetKey} {...m.scope} /></div>}
          {tab === 'quote' && (
            <Proposals costing={m.proposalsCosting} deal={m.deal} context={m.context} summary={m.summary} versionLabel={m.versionLabel}
              selectedVersionId={m.versionId} onSelectVersion={m.setVersionId} panel={m.panel} onTogglePanel={m.togglePanel}
              onDownloadQuote={m.downloadQuote} onChangeQuoteStatus={m.changeQuoteStatus} statusBusy={m.statusBusy} onGenerateQuote={m.generateQuote} onDownloadBoq={m.downloadBoq} />
          )}
        </section>
      </div>
    </div>
  );
}
