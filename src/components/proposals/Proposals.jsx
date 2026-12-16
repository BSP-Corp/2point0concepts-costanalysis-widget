import { memo, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { dateTime, date } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import DecisionModal from './DecisionModal.jsx';
import { versionNameOf } from '../../lib/versions.js';
import { GENERIC_ERROR } from '../../config/constants.js';
import { quoteStatusList, isApprovedStatus, isDeclinedStatus, isFinalStatus } from '../../lib/quoteStatus.js';

const READY = [['boq', 'BOQ'], ['milestones', 'Milestones'], ['scope', 'Scope']];

// One download chip (Quote PDF / BOQ CSV); busy while it prepares, the error in its tooltip.
function Dl({ label, title, run, disabled }) {
  const [st, setSt] = useState({ busy: false, error: '' });
  const click = () => {
    if (st.busy) return;
    setSt({ busy: true, error: '' });
    Promise.resolve().then(run).then(() => setSt({ busy: false, error: '' })).catch((e) => setSt({ busy: false, error: String((e && e.message) || e) }));
  };
  return (
    <button type="button" className={'ca-dl' + (st.error ? ' bad' : '')} onClick={click} disabled={disabled || st.busy} aria-busy={st.busy}
      title={st.error ? 'Download failed: ' + st.error : title}>
      <Icon name={st.error ? 'alert' : 'download'} size={10} />{st.busy ? 'Preparing…' : label}
    </button>
  );
}

/* Proposals (ops-app-ux DealHeader): one row per quote version — Version · Downloads · Date · Expiry · Total · Status.
   The selected version is highlighted; its status list is the Creator Quotation statuses (Approve / Decline ask first).
   A version without a saved quote offers Generate Quote (BOQ, Milestones and Scope must be ready; deal owner only). */
function Proposals({ costing, deal, context, summary, selectedVersionId, onSelectVersion, onDownloadQuote, onChangeQuoteStatus, statusBusy, onGenerateQuote, onDownloadBoq, onDownloadTechnical, onOpenProject, locked, selectedLineCount }) {
  const money = useMoney();
  const r = costing.readiness;
  const quotes = [...costing.quotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const vById = new Map(costing.versions.map((v) => [v.id, v]));
  const statuses = quoteStatusList(costing);
  const approvedQuote = quotes.find((q) => isApprovedStatus(q.status));
  const [confirm, setConfirm] = useState(null);
  const [genError, setGenError] = useState('');
  const [generating, setGenerating] = useState(false);
  const selectedQuote = quotes.find((q) => q.versionId === selectedVersionId);
  const missing = READY.filter(([k]) => !r[k]).map(([, n]) => n);
  const isOwner = !context || context.isDealOwner !== false;
  const canGenerate = !missing.length && isOwner && !generating && !locked;   // locked: a version of this quote is accepted
  const generate = () => {
    setGenerating(true); setGenError('');
    Promise.resolve().then(onGenerateQuote)
      .catch((err) => { console.error('[cost-analysis] generate quote failed', err); setGenError(GENERIC_ERROR); })
      .finally(() => setGenerating(false));
  };
  const pick = (q, st) => {
    if (!st || st === q.status) return;
    if (approvedQuote && approvedQuote.id !== q.id) return;   // another version is accepted: its siblings are locked
    const name = vById.get(q.versionId) ? versionNameOf(vById.get(q.versionId)) : 'V' + q.version;
    if (isFinalStatus(st)) setConfirm({ quote: q, action: isApprovedStatus(st) ? 'approve' : 'decline', status: st, name });
    else onChangeQuoteStatus(q, st);
  };
  return (
    <section className="ca-card" aria-labelledby="ca-prop-h">
      <div className="ca-card-head">
        <h2 id="ca-prop-h">Proposals</h2>
        {missing.length > 0 && <span className="ca-muted">To generate, complete: {missing.join(', ')}</span>}
        {!isOwner && <span className="ca-muted">Only {deal.owner || 'the deal owner'} can generate the quote.</span>}
        {(selectedLineCount != null ? selectedLineCount === 0 : !!selectedQuote && !(Number(selectedQuote.total) > 0)) && <span className="ca-nolines-note">⚠ No line items in the work packages yet. Add them to download the Quote and BOQ.</span>}
        {!selectedQuote && !locked && (
          <button type="button" className="ca-btn primary sm push" disabled={!canGenerate} aria-busy={generating} onClick={generate}
            title={missing.length ? 'Complete first: ' + missing.join(', ') : !isOwner ? 'Only the deal owner can generate the quote' : 'Generate the quotation PDF'}>
            {generating ? <span className="spinner" aria-hidden="true" /> : <Icon name="file" size={12} />}Generate Quote
          </button>
        )}
        {genError && <span className="ca-warn">{genError}</span>}
      </div>
      <div className="ca-scroll">
        <table className="ca-table ca-prop">
          <thead>
            <tr><th scope="col">VERSION</th><th scope="col">DOWNLOADS</th><th scope="col">DATE</th><th scope="col">EXPIRY</th>
              <th scope="col" className="n">TOTAL ({money.code})</th><th scope="col" className="n">STATUS</th></tr>
          </thead>
          <tbody>
            {!quotes.length && <tr><td colSpan={6} className="ca-empty">No proposal version has been generated yet.</td></tr>}
            {quotes.map((q) => {
              const v = vById.get(q.versionId);
              const sel = selectedVersionId === q.versionId;
              const approved = isApprovedStatus(q.status);
              const declined = isDeclinedStatus(q.status);
              const locked = isFinalStatus(q.status);
              const otherApproved = !!approvedQuote && !approved;
              // No line items on the version → status cannot be changed (selected version: its saved lines; others: total 0)
              const noLines = sel && selectedLineCount != null ? selectedLineCount === 0 : !(Number(q.total) > 0);
              const name = (v ? versionNameOf(v) : 'V' + q.version) + (q.status ? ' · ' + q.status : '');
              return (
                <tr key={q.id} className={sel ? 'is-sel' : ''}>
                  <td><button type="button" className={'ca-vname' + (sel ? ' on' : '')} aria-pressed={sel} onClick={() => onSelectVersion(q.versionId)}>{name}</button></td>
                  <td><span className="ca-dls">
                    <Dl label="Quote" disabled={noLines} title={noLines ? 'No line items in the work packages yet' : 'Download ' + q.quoteNumber + ' as PDF'} run={() => onDownloadQuote(q)} />
                    {onDownloadBoq && <Dl label="BOQ Pricing" disabled={noLines} title={noLines ? 'No line items in the work packages yet' : 'Download the BOQ with selling prices, subtotal, VAT and grand total of ' + (v ? versionNameOf(v) : 'V' + q.version)} run={() => onDownloadBoq(q.versionId, true)} />}
                    {onDownloadBoq && <Dl label="BOQ Non-pricing" disabled={noLines} title={noLines ? 'No line items in the work packages yet' : 'Download the BOQ without prices of ' + (v ? versionNameOf(v) : 'V' + q.version)} run={() => onDownloadBoq(q.versionId, false)} />}
                    {onDownloadTechnical && <button type="button" className="ca-dl ca-dl-dev" disabled title="Technical Proposal download is still in development"><Icon name="download" size={10} />Technical<span className="ca-dev-tag">In development</span></button>}
                  </span></td>
                  <td className="ca-muted">{dateTime(q.createdAt)}</td>
                  <td className="ca-muted">{q.expiryDate ? date(q.expiryDate) : '—'}</td>
                  <td className="n">{money.fmt(q.total)}</td>
                  <td className="n">
                    <span className={'ca-status-cell' + (noLines ? ' is-nolines' : '')}>
                      {noLines && <span className="ca-nolines" role="tooltip">⚠ No work package lines. Add them first.</span>}
                      {statusBusy === q.versionId && <span className="spinner" role="status" aria-label="Updating quote status" />}
                      {approved && q.projectId && onOpenProject && <button type="button" className="ca-mini" onClick={() => onOpenProject(q.projectId)}>View Project</button>}
                      <select className={'ca-status ' + (approved ? 'ok' : declined ? 'bad' : '')} aria-label="Quotation status" value={q.status || ''}
                        disabled={locked || otherApproved || noLines || !!statusBusy || !statuses.length} onChange={(ev) => pick(q, ev.target.value)}
                        title={otherApproved ? 'Another version of this deal is accepted: the status of this version cannot be changed' : noLines ? 'Add line items to this version to change its status' : undefined}>
                        {!q.status && <option value="">No status</option>}
                        {statuses.map((st) => <option key={st} value={st} disabled={otherApproved && isFinalStatus(st)}>{st}</option>)}
                      </select>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {confirm && (
        <DecisionModal action={confirm.action} versionName={confirm.name} quoteNumber={confirm.quote.quoteNumber}
          total={money.code + ' ' + money.fmt(confirm.quote.total)} status={confirm.status}
          onClose={() => setConfirm(null)} onConfirm={(po) => { const c = confirm; setConfirm(null); onChangeQuoteStatus(c.quote, c.status, po); }} />
      )}
    </section>
  );
}
export default memo(Proposals);
