import { memo, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { dateTime } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import QuoteDownload from './QuoteDownload.jsx';
import PopSelect from '../common/PopSelect.jsx';
import { versionNameOf } from '../../lib/versions.js';
import { GENERIC_ERROR } from '../../config/constants.js';
import { quoteStatusList, isFinalStatus, isDeclinedStatus, isApprovedStatus } from '../../lib/quoteStatus.js';

// BOQ / Milestones / Scope: the open section gets .is-selected; the others are subdued while one is open (.has-selection).
function Section({ id, label, state, note, active, onToggle }) {
  return (
    <div className={'cell cell-btn' + (active ? ' is-selected' : '')}>
      <button type="button" className={'pill-btn ' + state + (active ? ' is-selected' : '')} aria-pressed={active} onClick={() => onToggle(id)}>{label}</button>
      <span className={'cell-note ' + state}>{note}</span>
    </div>
  );
}

function CommercialStrip({ costing, deal, context, summary, versionLabel, selectedVersionId, onSelectVersion, panel, onTogglePanel, onDownloadQuote, onGenerateQuote, onDownloadBoq, onChangeQuoteStatus, statusBusy }) {
  const money = useMoney();
  const r = costing.readiness;
  const quote = costing.quotes.find((q) => q.versionId === selectedVersionId);
  const selectedVersion = costing.versions.find((v) => v.id === selectedVersionId);
  const sectionOpen = panel === 'boq' || panel === 'milestones' || panel === 'scope';
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const missing = ['boq', 'milestones', 'scope'].filter((k) => !r[k]).map((k) => (k === 'boq' ? 'BOQ' : k[0].toUpperCase() + k.slice(1)));
  const isOwner = !context || context.isDealOwner !== false;
  const canGenerate = !missing.length && isOwner && !generating && !(quote && isDeclinedStatus(quote.status));
  const generateTitle = missing.length ? 'Complete first: ' + missing.join(', ') : !isOwner ? 'Only ' + (deal.owner || 'the deal owner') + ' can generate the quote' : 'Generate the quotation PDF';
  const generate = () => {
    setGenerating(true); setGenError('');
    Promise.resolve().then(onGenerateQuote)
      .catch((err) => { console.error('[cost-analysis] generate quote failed', err); setGenError(GENERIC_ERROR); })
      .finally(() => setGenerating(false));
  };
  const statuses = quoteStatusList(costing);
  const locked = !!quote && isFinalStatus(quote.status);   // approved / declined: final
  // All Quotation statuses (Status form, Module "Quotation"). Approve / Decline are not allowed while another version is approved.
  const otherApproved = !!quote && costing.quotes.some((x) => x.versionId !== quote.versionId && isApprovedStatus(x.status));
  const statusOptions = statuses.map((st) => ({ value: st, label: st, disabled: otherApproved && isFinalStatus(st), hint: 'Another version of this deal is already approved' }));
  return (
    <div className="scroll">
      <div className={'strip' + (sectionOpen ? ' has-selection' : '')} aria-label="Version control and commercial actions">
        <div className="cell">
          <div className="cell-label version-label">Version{selectedVersion && selectedVersion.isCurrent && <span className="current-chip">Current</span>}</div>
          {/* Version control: options = this Estimate + its Versions lookup (labels = Quote_No - Version) */}
          {costing.versions.length > 1 ? (
            <span className="version-select">
              <PopSelect label="Version" className="version-trigger" minWidth={260} value={selectedVersionId}
                options={costing.versions.map((v) => ({ value: v.id, label: versionNameOf(v) }))} onChange={onSelectVersion} />
            </span>
          ) : <div className="cell-val trunc" title={versionLabel}>{selectedVersion ? versionNameOf(selectedVersion) : versionLabel}</div>}
        </div>
        <div className="cell"><div className="cell-label">Total price</div><div className="cell-val">{money.code} {money.fmt(summary.total.price)}</div></div>
        <div className="cell"><div className="cell-label">Deal owner</div><div className="cell-val trunc" title={deal.owner}>{deal.owner}</div></div>
        <Section id="boq" label="BOQ" state={r.boq ? 'ready' : 'required'} note={r.boq ? 'Ready' : 'Required'} active={panel === 'boq'} onToggle={onTogglePanel} />
        <Section id="milestones" label="Milestones" state={r.milestones ? 'ready' : 'required'} note={r.milestones ? 'Ready' : 'Required'} active={panel === 'milestones'} onToggle={onTogglePanel} />
        <Section id="scope" label="Scope" state={r.scope ? 'ready' : 'required'} note={r.scope ? 'Ready' : 'Required'} active={panel === 'scope'} onToggle={onTogglePanel} />
        <div className="cell cell-center quote-status-cell">
          <div className="cell-label">Quotation Status</div>
          {/* The selected version's status; changing it uses the same status update as before (Widget.createupdateestimate, action "status"). */}
          <PopSelect label="Quotation Status" className="status-trigger" minWidth={200} value={quote ? quote.status || '' : ''}
            placeholder={quote ? 'No status' : 'No quote'} disabled={!quote || locked || !!statusBusy || !statusOptions.length}
            options={statusOptions}
            onChange={(st) => { if (quote && st && st !== quote.status) onChangeQuoteStatus(quote, st); }} />
          {quote && statusBusy === quote.versionId && <span className="cell-date">Updating…</span>}
        </div>
        <div className="cell cell-center">
          <div className="cell-label">Quote generated</div>
          {quote ? (
            <>
              <QuoteDownload quote={quote} onDownload={onDownloadQuote} />
              <div className="cell-date">{dateTime(quote.createdAt)}</div>
            </>
          ) : (
            <>
              <button type="button" className="btn primary sm" disabled={!canGenerate} aria-busy={generating} title={generateTitle} onClick={generate}>
                {generating ? <span className="spinner" aria-hidden="true" /> : <Icon name="file" size={14} />}Generate Quote
              </button>
              <div className="cell-date warn">{genError || 'Not generated'}</div>
            </>
          )}
        </div>
        <div className="cell cell-center">
          <div className="cell-label">BOQ</div>
          <span className="ca-boq-btns">
            <button type="button" className="btn outline sm" disabled={!r.boq || !onDownloadBoq} onClick={() => onDownloadBoq(selectedVersionId, true)} title={r.boq ? 'BOQ with selling prices, subtotal, VAT and grand total' : 'Complete the BOQ first'}>
              <Icon name="download" size={14} />Pricing
            </button>
            <button type="button" className="btn outline sm" disabled={!r.boq || !onDownloadBoq} onClick={() => onDownloadBoq(selectedVersionId, false)} title={r.boq ? 'BOQ without prices' : 'Complete the BOQ first'}>
              <Icon name="download" size={14} />Non-pricing
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
export default memo(CommercialStrip);
