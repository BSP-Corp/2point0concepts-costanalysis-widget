import { memo } from 'react';
import Icon from '../common/Icon.jsx';
import { isRecordId } from '../../lib/calc.js';
import { openCrmDeal } from '../../api/source.js';

const initials = (name) => String(name || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function DealHeader({ deal }) {
  // Quote number + site; an internal record ID is never shown.
  const quoteRef = isRecordId(deal.id) ? '' : deal.id;
  const ini = initials(deal.owner);
  return (
    <div className="deal-head">
      <div className="deal-tile owner-tile">
        <div className="label">Deal owner</div>
        <div className="owner-row">
          <span className={'avatar' + (ini ? ' has-initials' : '')} aria-hidden="true">{ini || <Icon name="user" size={20} />}</span>
          <div className="owner-text">
            <div className="owner-name">{deal.owner || 'Not assigned'}</div>
            {deal.accountName && <div className="sub" title="CRM account">{deal.accountName}</div>}
          </div>
        </div>
      </div>
      <div className="deal-tile deal-card">
        <div className="deal-card-top">
          <div className="label">Active CRM deal</div>
          <span className="deal-card-actions">
            {/^\d+$/.test(String(deal.crmDealId || '')) && (
              <button type="button" className="crm-link" onClick={() => openCrmDeal(deal.crmDealId)} title="Open this deal in Zoho CRM (new tab)">
                View Deal in CRM<Icon name="arrowUpRight" size={15} />
              </button>
            )}
            <span className="live-dot" title="Linked to the CRM deal" />
          </span>
        </div>
        <div className="deal-title" title={deal.title}>{deal.title}</div>
        {(quoteRef || deal.site) && (
          <div className="deal-meta">
            {quoteRef && <span className="meta-chip" title="Quote number (Estimate · Quote No)"><Icon name="file" size={13} /><i className="chip-k">Quote No</i>{quoteRef}</span>}
            {deal.site && <span className="meta-chip" title="Project reference (Estimate · Project Reference)"><Icon name="pin" size={13} /><i className="chip-k">Project Ref</i>{deal.site}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
export default memo(DealHeader);
