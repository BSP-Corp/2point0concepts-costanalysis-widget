import { memo, useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon.jsx';

/* Approve / Decline a version: asks before the quote status is changed.
   Approve also asks for the Customer PO Number (sent to the Books sales order and the project): Confirm stays disabled until it is entered.
   Confirm changes the status; Cancel, × or Esc go back without changing anything. */
function DecisionModal({ action, versionName, quoteNumber, total, status, onConfirm, onClose }) {
  const approve = action === 'approve';
  const [po, setPo] = useState('');
  const poOk = !approve || po.trim() !== '';
  const box = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (ev) => { if (ev.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    if (box.current) box.current.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const title = (approve ? 'Approve ' : 'Decline ') + versionName + '?';
  return (
    <div className="modal-backdrop" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <div className={'modal decision-modal ' + (approve ? 'is-approve' : 'is-decline')} role="alertdialog" aria-modal="true" aria-labelledby="decision-title" tabIndex={-1} ref={box}>
        <div className="modal-head">
          <div className="decision-head">
            <span className="decision-ico" aria-hidden="true"><Icon name={approve ? 'check' : 'x'} size={18} /></span>
            <div>
              <div className="label">{approve ? 'Approve version' : 'Decline version'}</div>
              <h2 id="decision-title">{title}</h2>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="modal-body">
          <dl className="decision-facts">
            <div><dt>Version</dt><dd>{versionName}</dd></div>
            <div><dt>Quote</dt><dd>{quoteNumber || '—'}</dd></div>
            <div><dt>Total</dt><dd>{total}</dd></div>
            <div><dt>New quotation status</dt><dd><b>{status}</b></dd></div>
          </dl>
          {approve && (
            <label className="decision-po">
              <span>Customer PO Number <i className="req">*</i></span>
              <input className="cell-input" type="text" value={po} maxLength={100} placeholder="Enter the customer's PO number" autoFocus
                onChange={(ev) => setPo(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter' && po.trim()) onConfirm(po.trim()); }} />
              <small>Required to approve. It is saved on the quote, the Books sales order and the project.</small>
            </label>
          )}
          <p className="decision-note">
            {approve
              ? 'Only one version of this deal can be approved. Once approved, this version is locked and the other versions can no longer be approved or declined.'
              : 'Once declined, this version is locked: its status and its line items can no longer be changed.'}
          </p>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn outline sm" onClick={onClose}>Cancel</button>
          <button type="button" className={'btn sm ' + (approve ? 'primary' : 'decline-solid')} onClick={() => onConfirm(approve ? po.trim() : '')} disabled={!poOk} autoFocus={!approve}
            title={poOk ? undefined : 'Enter the Customer PO Number first'}>
            <Icon name={approve ? 'check' : 'x'} size={13} />{approve ? 'Confirm approve' : 'Confirm decline'}
          </button>
        </div>
      </div>
    </div>
  );
}
export default memo(DecisionModal);
