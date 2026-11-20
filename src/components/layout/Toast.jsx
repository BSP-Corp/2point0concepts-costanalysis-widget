import { memo } from 'react';
import Icon from '../common/Icon.jsx';

// Top-centre notification (macOS style). tone: success | error. Success toasts auto-reload the page after 3 s (App).
function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div className={'toast toast-' + toast.tone} role={toast.tone === 'error' ? 'alert' : 'status'} aria-live="polite">
      <span className="toast-ico"><Icon name={toast.tone === 'error' ? 'alert' : 'check'} size={15} /></span>
      <span className="toast-text">{toast.text}</span>
      {toast.tone === 'success' && <span className="toast-bar" aria-hidden="true" />}
    </div>
  );
}
export default memo(Toast);
