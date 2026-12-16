import { memo, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { dateTime, date } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import QuoteDownload from './QuoteDownload.jsx';
import DecisionModal from './DecisionModal.jsx';
import { versionNameOf } from '../../lib/versions.js';
import { quoteStatusList, approvedStatusOf, declinedStatusOf, isApprovedStatus, isDeclinedStatus } from '../../lib/quoteStatus.js';

// Quote status options = costing.quoteStatuses (Creator Status records with Module "Quotation", via Widget.get_cost_analysis).
// onOpenProject(projectId): View Project on the approved version, when a Project links to it (Accepted_Estimate).
function VersionHistory({ costing, selectedVersionId, onSelectVersion, onDownloadQuote, onChangeQuoteStatus, statusBusy, onOpenProject }) {
  const money = useMoney();
  const quotes = [...costing.quotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const vById = new Map(costing.versions.map((v) => [v.id, v]));
  const statusOptions = quoteStatusList(costing);
  const approvedStatus = approvedStatusOf(statusOptions);
  const declinedStatus = declinedStatusOf(statusOptions);
  const approvedQuote = quotes.find((q) => isApprovedStatus(q.status));   // only one version of the deal can be approved
  const [confirm, setConfirm] = useState(null);                             // {quote, action, status} waiting for the confirmation popup
  return (
    <div className="history">
      <div className="eyebrow muted-eyebrow">Version history</div>
      <p className="muted small">Most recent proposal first. Select a row to review its saved commercial summary.</p>
      <div className="scroll history-box">
        <table className="history-table">
          <thead>
            <tr>
              <th scope="col">Version</th><th scope="col">Quote</th><th scope="col">Date</th><th scope="col">Expiry Date</th>
              <th scope="col">Total</th><th scope="col">Quotation Status</th>
              <th scope="col" className="n">Approval</th>
            </tr>
          </thead>
          <tbody>
            {!quotes.length && (
              <tr><td colSpan={7} className="empty">No proposal version has been generated yet.</td></tr>
            )}
            {quotes.map((q) => {
              const v = vById.get(q.versionId);
              const approved = isApprovedStatus(q.status);
              const declined = isDeclinedStatus(q.status);
              const blocked = !!approvedQuote && !approved;          // another version is already approved
              const ask = (action, target) => setConfirm({ quote: q, action, status: target, name: v ? versionNameOf(v) : 'V' + q.version });
              return (
                <tr key={q.id} className={selectedVersionId === q.versionId ? 'is-selected' : ''}>
                  <td>
                    <button type="button" className="link-btn" onClick={() => onSelectVersion(q.versionId)}>
                      {v ? versionNameOf(v) : 'V' + q.version}{v && v.name ? ' · ' + v.name : ''}
                    </button>
                  </td>
                  <td>
                    <QuoteDownload quote={q} onDownload={onDownloadQuote} />
                  </td>
                  <td className="muted nowrap">{dateTime(q.createdAt)}</td>
                  <td className="muted nowrap">{q.expiryDate ? date(q.expiryDate) : '—'}</td>
                  <td className="mono nowrap">{money.code} {money.fmt(q.total)}</td>
                  <td>
                    <span className="status-readonly">{q.status || 'No status'}</span>
                    {statusBusy === q.versionId && <span className="spinner status-spinner" role="status" aria-label="Updating quote status" />}
                  </td>
                  <td className="n approval-cell">
                    {approved && <span className="decision-badge approved">Approved</span>}
                    {approved && q.projectId && onOpenProject && (
                      <button type="button" className="btn outline xs view-project" onClick={() => onOpenProject(q.projectId)} title="Open the project of this approved version">
                        View Project
                      </button>
                    )}
                    {declined && <span className="decision-badge declined">Declined</span>}
                    {!approved && !declined && (
                      <div className="approval-actions">
                        <button type="button" className="btn primary sm" disabled={blocked || !approvedStatus || !!statusBusy}
                          onClick={() => ask('approve', approvedStatus)}
                          title={blocked ? 'Another version of this deal is already approved' : !approvedStatus ? 'No approval status is set up for quotations in Creator' : 'Approve this version (' + approvedStatus + ')'}>
                          Approve
                        </button>
                        <button type="button" className="btn decline sm" disabled={blocked || !declinedStatus || !!statusBusy}
                          onClick={() => ask('decline', declinedStatus)}
                          title={blocked ? 'Another version of this deal is already approved' : !declinedStatus ? 'No decline status is set up for quotations in Creator' : 'Decline this version (' + declinedStatus + ')'}>
                          Decline
                        </button>
                      </div>
                    )}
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
          onClose={() => setConfirm(null)}
          onConfirm={(po) => { const c = confirm; setConfirm(null); onChangeQuoteStatus(c.quote, c.status, po); }} />
      )}
    </div>
  );
}
export default memo(VersionHistory);
