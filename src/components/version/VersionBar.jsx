import { memo } from 'react';
import Icon from '../common/Icon.jsx';

/* Version control for the selected version (Widget.createupdateestimate).
   Update Changes → opens the save choice: "update" (into the selected quote) or "create" (next version of the same Deal)
   Duplicate → opens the Duplicate popup (new quotation against a chosen Deal). No change → no Update Changes. */
// locked: the selected version is approved — read-only (Duplicate stays available: it creates a new quotation).
function VersionBar({ versionName, nextVersionName, changes, busy, error, canDuplicate, onSave, onDiscard, onDuplicate, locked, lockedBy, onViewProject }) {
  if (!canDuplicate) return null;
  const n = locked ? 0 : changes ? changes.count : 0;
  const sub = error
    || (locked ? (lockedBy ? lockedBy + ' of this quote is accepted, so every version is read-only. Duplicate to start a new quotation.' : versionName + ' is approved and is read-only. Duplicate it to start a new quotation.')
      : n === 0 ? 'No unsaved changes on ' + versionName + '.'
        : 'Update Changes lets you update ' + versionName + ' or save as ' + nextVersionName + '.');
  return (
    <div className={'version-bar' + (n ? ' is-dirty' : '')} role="region" aria-label="Version control">
      <div className="version-bar-info">
        <span className="vb-dot" aria-hidden="true" />
        <div>
          <div className="vb-title">{n ? n + ' unsaved change' + (n === 1 ? '' : 's') : versionName}</div>
          <div className={'vb-sub' + (error ? ' is-error' : '')}>{sub}</div>
        </div>
      </div>
      <div className="version-bar-actions">
        {locked && <span className="vb-lock"><Icon name="lock" size={13} />Read-only</span>}
        {locked && onViewProject && (
          <button type="button" className="vb-btn vb-ghost" onClick={onViewProject} title="Open the project of this approved version">View Project</button>
        )}
        {n > 0 && (
          <button type="button" className="vb-btn vb-ghost" onClick={onDiscard} disabled={!!busy} title="Discard all unsaved changes">Discard</button>
        )}
        {n > 0 && (
          <button type="button" className="vb-btn vb-create" onClick={onSave} disabled={!!busy} aria-busy={busy === 'create' || busy === 'update'}
            title={'Update ' + versionName + ' or save as ' + nextVersionName}>
            {busy === 'create' || busy === 'update' ? <span className="spinner" aria-hidden="true" /> : <Icon name="check" size={14} />}
            {busy === 'update' || busy === 'create' ? 'Updating…' : 'Update Changes'}
          </button>
        )}
        <button type="button" className="vb-btn vb-update" onClick={onDuplicate} disabled={!!busy} aria-busy={busy === 'duplicate'}
          title="Create a new quotation from this version against a Deal you choose">
          {busy === 'duplicate' ? <span className="spinner" aria-hidden="true" /> : <Icon name="file" size={14} />}
          {busy === 'duplicate' ? 'Duplicating…' : 'Duplicate'}
        </button>
      </div>
    </div>
  );
}
export default memo(VersionBar);
