import { memo, useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { toCreatorDate } from './DuplicateModal.jsx';
import { date as formatDate } from '../../lib/format.js';

const todayIso = () => { const now = new Date(); return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0'); };

// Update Changes → the user decides: save into the current quote (action "update") or as the next version (action "create").
function SaveChoiceModal({ versionName, nextVersionName, count, recommended, busy, error, latestExpiry, onClose, onConfirm, leaving }) {
  const [choice, setChoice] = useState(recommended === 'update' ? 'update' : 'create');
  // A new version needs its own expiry date (Estimate.Expiry_Date), chosen here before it is created.
  const [expiry, setExpiry] = useState(latestExpiry ? latestExpiry.date : '');   // from the latest version; editable
  const [touched, setTouched] = useState(false);
  const today = todayIso();
  const expiryError = choice !== 'create' ? '' : !expiry ? 'Select the expiry date of ' + nextVersionName + '.' : expiry < today ? 'The expiry date cannot be in the past.' : '';
  const confirm = () => {
    setTouched(true);
    if (expiryError) return;
    onConfirm(choice, choice === 'create' ? { expiryDate: toCreatorDate(expiry) } : undefined);
  };
  const dialog = useRef(null);
  useEffect(() => {
    const onKey = (ev) => { if (ev.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    if (dialog.current) dialog.current.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, busy]);
  const options = [
    { key: 'update', icon: 'edit', title: 'Update the current quote', text: 'Save the changes into ' + versionName + '. No new version is created.' },
    { key: 'create', icon: 'layers', title: 'Create a new version', text: 'Save the changes as ' + nextVersionName + '. ' + versionName + ' stays unchanged.' }
  ];
  return (
    <div className={'modal-backdrop' + (leaving ? ' is-leaving' : '')} onMouseDown={(ev) => { if (ev.target === ev.currentTarget && !busy) onClose(); }}>
      <div className="modal save-modal" role="dialog" aria-modal="true" aria-labelledby="save-title" tabIndex={-1} ref={dialog}>
        <div className="modal-head">
          <div>
            <div className="label">Update Changes</div>
            <h2 id="save-title">How do you want to save?</h2>
            <p className="muted small">{count} unsaved change{count === 1 ? '' : 's'} on {versionName}.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={busy} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="modal-body save-body" role="radiogroup" aria-label="Save option">
          {options.map((o) => (
            <button key={o.key} type="button" role="radio" aria-checked={choice === o.key} disabled={busy}
              className={'save-option' + (choice === o.key ? ' is-selected' : '')} onClick={() => setChoice(o.key)}>
              <span className="save-option-ico"><Icon name={o.icon} size={16} /></span>
              <span className="save-option-text"><b>{o.title}</b><span>{o.text}</span></span>
              <span className="save-option-check" aria-hidden="true"><Icon name="check" size={13} /></span>
            </button>
          ))}
          {choice === 'create' && (
            <div className={'expiry-field' + (touched && expiryError ? ' has-error' : '')}>
              <label htmlFor="new-version-expiry">Expiry date of {nextVersionName} <span className="req-mark">*</span></label>
              <input id="new-version-expiry" className="cell-input" type="date" min={today} value={expiry} disabled={busy} required
                onChange={(ev) => { setExpiry(ev.target.value); setTouched(true); }} />
              {touched && expiryError
                ? <div className="dup-msg">{expiryError}</div>
                : <div className="expiry-hint">{latestExpiry ? 'Taken from ' + latestExpiry.from + ' (' + formatDate(latestExpiry.date) + '). Change it if needed.' : 'The new version is valid until this date.'}</div>}
            </div>
          )}
          {error && <p className="note err">{error}</p>}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn outline sm" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn primary sm" onClick={confirm} disabled={busy} aria-busy={busy}>
            {busy ? <><span className="spinner" aria-hidden="true" />Saving…</> : choice === 'update' ? 'Update ' + versionName : 'Create ' + nextVersionName}
          </button>
        </div>
      </div>
    </div>
  );
}
export default memo(SaveChoiceModal);
