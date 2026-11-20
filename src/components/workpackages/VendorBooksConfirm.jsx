import { memo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// The picked vendor has no Zoho Books ID for the quote's organization: keep it (created in Books when its PO is raised) or clear it.
// Rendered on <body> so the line popup (an animated, transformed box) cannot clip it.
function VendorBooksConfirm({ vendor, onYes, onNo }) {
  const dialog = useRef(null);
  useEffect(() => {
    const onKey = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); onNo(); } };
    document.addEventListener('keydown', onKey, true);
    if (dialog.current) dialog.current.focus();
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onNo]);
  return createPortal(
    <div className="modal-backdrop vendor-confirm">
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="vendor-confirm-title" tabIndex={-1} ref={dialog}>
        <div className="modal-head">
          <div>
            <div className="label">Vendor not in Zoho Books</div>
            <h2 id="vendor-confirm-title">Create {vendor} in this organization?</h2>
            <p className="muted small">{vendor} has no Zoho Books ID for this quote's organization. Choose Yes to keep the vendor; it is created in Zoho Books when its purchase order is raised.</p>
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn outline" onClick={onNo}>No, clear vendor</button>
          <button type="button" className="btn primary" onClick={onYes}>Yes, create vendor</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
export default memo(VendorBooksConfirm);
