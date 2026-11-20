import { memo, useEffect, useRef } from 'react';
import Icon from '../common/Icon.jsx';

// After a version is approved: stay on the Cost Analysis or open the Project created from it (Project Widget).
function ApprovedModal({ versionName, onStay, onProject, leaving }) {
  const dialog = useRef(null);
  useEffect(() => {
    const onKey = (ev) => { if (ev.key === 'Escape') onStay(); };
    document.addEventListener('keydown', onKey);
    if (dialog.current) dialog.current.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onStay]);
  return (
    <div className={'modal-backdrop' + (leaving ? ' is-leaving' : '')} onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onStay(); }}>
      <div className="modal approved-modal" role="dialog" aria-modal="true" aria-labelledby="approved-title" tabIndex={-1} ref={dialog}>
        <div className="modal-head">
          <div>
            <div className="label">Quote approved</div>
            <h2 id="approved-title">{versionName} is approved</h2>
            <p className="muted small">The project is ready. Where do you want to continue?</p>
          </div>
          <button type="button" className="icon-btn" onClick={onStay} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn outline" onClick={onStay}>Stay in Cost Analysis</button>
          <button type="button" className="btn primary" onClick={onProject}>Go to Project</button>
        </div>
      </div>
    </div>
  );
}
export default memo(ApprovedModal);
