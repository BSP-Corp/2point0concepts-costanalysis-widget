import { memo, useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { getDeals } from '../../api/source.js';
import AutoText from '../common/AutoText.jsx';

// Duplicate quotation: the new quote is created against the Deal chosen here (CRM Deals via Widget.deal_stage "deals").
// Only the fields needed to create the new quotation are asked; lines, scopes and milestones are copied from the current version.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const toCreatorDate = (iso) => { const [y, m, d] = String(iso).split('-'); return d && m && y ? d + '-' + MONTHS[Number(m) - 1] + '-' + y : ''; };
const todayIso = () => { const now = new Date(); return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0'); };

function DuplicateModal({ estimateId, sourceName, projectReference, latestExpiry, busy, error, onClose, onCreate, leaving }) {
  const [search, setSearch] = useState('');
  const [deals, setDeals] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [deal, setDeal] = useState(null);
  const [reference, setReference] = useState(projectReference || '');
  const [quoteDate, setQuoteDate] = useState(todayIso());
  const [expiry, setExpiry] = useState(latestExpiry ? latestExpiry.date : '');   // from the latest version; editable
  const [touched, setTouched] = useState(false);
  const dialog = useRef(null);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      getDeals(estimateId, search)
        .then((res) => { if (alive) { setDeals(res.deals || []); setLoadError(''); } })
        .catch((err) => { console.error('[cost-analysis] deals unavailable', err); if (alive) setLoadError('Deals could not be loaded.'); });
    }, search ? 300 : 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [estimateId, search]);

  useEffect(() => {
    const onKey = (ev) => { if (ev.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    if (dialog.current) dialog.current.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, busy]);

  const missing = { deal: !deal, reference: !reference.trim(), date: !quoteDate, expiry: !expiry || expiry < quoteDate };
  const valid = !missing.deal && !missing.reference && !missing.date && !missing.expiry;
  const submit = () => {
    setTouched(true);
    if (!valid || busy) return;
    onCreate({ deal_id: deal.id, deal_name: deal.name, project_reference: reference.trim(), date: toCreatorDate(quoteDate), expiry_date: toCreatorDate(expiry) });
  };

  return (
    <div className={'modal-backdrop' + (leaving ? ' is-leaving' : '')} onMouseDown={(ev) => { if (ev.target === ev.currentTarget && !busy) onClose(); }}>
      <div className="modal dup-modal" role="dialog" aria-modal="true" aria-labelledby="dup-title" tabIndex={-1} ref={dialog}>
        <div className="modal-head">
          <div>
            <div className="label">New quotation</div>
            <h2 id="dup-title">Duplicate quotation</h2>
            <p className="muted small">Copies the lines, scopes and milestones of {sourceName}. Versions are not copied.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={busy} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="modal-body dup-body">
          <div className={'dup-field' + (touched && missing.deal ? ' has-error' : '')}>
            <label htmlFor="dup-deal">Deal <span className="req-mark">*</span></label>
            <input id="dup-deal" className="cell-input" value={search} placeholder="Search deals by name" disabled={busy}
              onChange={(ev) => { setSearch(ev.target.value); setDeal(null); }} />
            <div className="dup-deals" role="listbox" aria-label="Deals">
              {loadError && <div className="dup-empty">{loadError}</div>}
              {!loadError && !deals && <div className="dup-empty">Loading deals…</div>}
              {!loadError && deals && !deals.length && <div className="dup-empty">No deal matches "{search}"</div>}
              {deals && deals.map((item) => (
                <button key={item.id} type="button" role="option" aria-selected={deal && deal.id === item.id} disabled={busy}
                  className={'dup-deal' + (deal && deal.id === item.id ? ' is-selected' : '')} onClick={() => setDeal(item)}>
                  <span className="dup-deal-name">{item.name}</span>
                  <span className="dup-deal-meta">{[item.account, item.stage].filter(Boolean).join(' · ')}</span>
                </button>
              ))}
            </div>
            {touched && missing.deal && <div className="dup-msg">Select the deal for the new quotation.</div>}
          </div>
          <div className="dup-row">
            <div className={'dup-field' + (touched && missing.reference ? ' has-error' : '')}>
              <label htmlFor="dup-ref">Project reference <span className="req-mark">*</span></label>
              <AutoText id="dup-ref" className="cell-input" value={reference} disabled={busy} onChange={(ev) => setReference(ev.target.value)} />
              {touched && missing.reference && <div className="dup-msg">Required.</div>}
            </div>
            <div className={'dup-field' + (touched && missing.date ? ' has-error' : '')}>
              <label htmlFor="dup-date">Quote date <span className="req-mark">*</span></label>
              <input id="dup-date" className="cell-input" type="date" value={quoteDate} disabled={busy} onChange={(ev) => setQuoteDate(ev.target.value)} />
              {touched && missing.date && <div className="dup-msg">Required.</div>}
            </div>
            <div className={'dup-field' + (touched && missing.expiry ? ' has-error' : '')}>
              <label htmlFor="dup-expiry">Expiry date <span className="req-mark">*</span></label>
              <input id="dup-expiry" className="cell-input" type="date" min={quoteDate} value={expiry} disabled={busy} onChange={(ev) => setExpiry(ev.target.value)} />
              {touched && missing.expiry ? <div className="dup-msg">{expiry ? 'Must be on or after the quote date.' : 'Required.'}</div>
                : latestExpiry && <div className="dup-hint">From {latestExpiry.from}; change it if needed.</div>}
            </div>
          </div>
          {error && <p className="note err">{error}</p>}
        </div>
        <div className="modal-foot">
          <div className="stage-change">{deal ? <><span className="muted">Deal</span><b>{deal.name}</b></> : <span className="muted">* Required fields</span>}</div>
          <button type="button" className="btn outline sm" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn primary sm" onClick={submit} disabled={busy} aria-busy={busy}>
            {busy ? <><span className="spinner" aria-hidden="true" />Creating…</> : 'Create Duplicate'}
          </button>
        </div>
      </div>
    </div>
  );
}
export default memo(DuplicateModal);
