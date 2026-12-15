import { memo, useState } from 'react';
import { getProductFile } from '../../api/source.js';
import { docName } from '../../lib/itemDocs.js';
import { saveBlob } from '../../lib/quotePdf.js';
import { base64Bytes } from '../../lib/zip.js';

/* Spec Sheet / Certifications of a line's item (from the hardware list): the file name; a click downloads it. */
function DocLink({ productId, value, field }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = docName(value);
  if (!name || !productId) return <span className="doc-none">—</span>;
  const open = (e) => {
    e.stopPropagation();
    if (busy) return;
    setBusy(true); setFailed(false);
    getProductFile(productId, field)
      .then((r) => {
        if (!r || r.status !== 'success' || !r.content) throw new Error((r && r.message) || 'File unavailable');
        saveBlob(new Blob([base64Bytes(r.content)], { type: 'application/octet-stream' }), r.name || name);
      })
      .catch((err) => { console.error('[cost-analysis] item document unavailable', { productId, field, err }); setFailed(true); })
      .finally(() => setBusy(false));
  };
  return (
    <button type="button" className={'doc-link' + (failed ? ' is-failed' : '')} onClick={open} onMouseDown={(e) => e.stopPropagation()} disabled={busy}
      title={failed ? 'Could not download ' + name + ' — try again' : 'Download ' + name}>
      {busy ? 'Downloading…' : name}
    </button>
  );
}
export default memo(DocLink);
