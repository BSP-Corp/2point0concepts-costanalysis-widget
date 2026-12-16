import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getLogisticsFile, saveLogistics, uploadLogisticsFile } from '../../api/source.js';
import { docName } from '../../lib/itemDocs.js';
import { saveBlob } from '../../lib/quotePdf.js';
import { base64Bytes } from '../../lib/zip.js';
import { amount } from '../../lib/format.js';

const DOC_TYPES = ['Forwarder quote', 'Packing list', 'Commercial invoice'];   // = Logistics_Document.Document_Type choices
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

function download(estimateId, kind, id, name, onError) {
  return getLogisticsFile(estimateId, kind, id)
    .then((r) => {
      if (!r || r.status !== 'success' || !r.content) throw new Error((r && r.message) || 'File unavailable');
      saveBlob(new Blob([base64Bytes(r.content)], { type: 'application/octet-stream' }), r.name || name);
    })
    .catch(onError);
}

/* Forwarder quote of a shipment: "Upload quote" → forwarder, amount (replaces the calculated freight) and the PDF
   (Shipment fields Forwarder, Forwarder_Quote_Amount, Forwarder_quote). The green chip opens the same form. */
export const QuoteButton = memo(function QuoteButton({ sh, data, estimateId, disabled, onSaved, onError, money }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ forwarder: '', amount: '', file: null });
  const [busy, setBusy] = useState(false);
  const has = num(sh.quoteAmount) > 0;
  // The form floats above the page (portal, fixed position) so the table's scroll box never cuts it off;
  // it opens below the button, or above it when there is no room, and follows the button on scroll / resize.
  const btn = useRef(null);
  const pop = useRef(null);
  const [pos, setPos] = useState(null);
  const place = () => {
    if (!btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const h = pop.current ? pop.current.offsetHeight : 300;
    const below = window.innerHeight - r.bottom;
    const top = below >= h + 12 || below >= r.top ? r.bottom + 6 : Math.max(8, r.top - h - 6);
    const left = Math.max(8, Math.min(r.right - 260, window.innerWidth - 268));
    setPos({ top, left });
  };
  useLayoutEffect(() => { if (open) place(); }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (pop.current && !pop.current.contains(e.target) && btn.current && !btn.current.contains(e.target)) setOpen(false); };
    const onMove = () => place();
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => { document.removeEventListener('mousedown', onDoc); window.removeEventListener('scroll', onMove, true); window.removeEventListener('resize', onMove); };
  }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { setF({ forwarder: sh.forwarderId || '', amount: sh.quoteAmount || '', file: null }); setOpen(true); };
  const submit = (remove) => {
    setBusy(true);
    const fields = remove ? { forwarder_id: '', quote_amount: '' } : { forwarder_id: f.forwarder, quote_amount: f.amount };
    saveLogistics(estimateId, 'save_shipment', { shipment_id: sh.id, fields })
      .then(() => (!remove && f.file ? uploadLogisticsFile('All_Shipments', sh.id, 'Forwarder_quote', f.file) : null))
      .then(() => { setOpen(false); onSaved(); }, onError)
      .finally(() => setBusy(false));
  };
  return (
    <span className="lg-qwrap">
      {has
        ? <button ref={btn} type="button" className="lg-quote is-ok" disabled={disabled} onClick={start}><span>✓ {sh.forwarder || 'Quote'}</span><b>{amount(money.conv(sh.quoteAmount))}</b></button>
        : <button ref={btn} type="button" className="lg-quote" disabled={disabled} onClick={start}>⤒ Upload quote</button>}
      {open && createPortal(
        <div ref={pop} className="app ca lg-pop lg-pop-float" role="dialog" aria-label={'Forwarder quote · ' + sh.vendor}
          style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden' }}>
          <b>Forwarder quote · {sh.vendor}</b>
          <label>Forwarder<select className="lg-sel" value={f.forwarder} onChange={(e) => setF({ ...f, forwarder: e.target.value })}>
            <option value="">Select</option>{(data.forwarders || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label>Amount ({money.base})<input className="lg-in lg-num" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
          <label>Quote PDF<input type="file" onChange={(e) => setF({ ...f, file: e.target.files[0] || null })} /></label>
          {sh.quoteFile && <button type="button" className="lg-link" onClick={() => download(estimateId, 'shipment', sh.id, docName(sh.quoteFile), onError)}>{docName(sh.quoteFile)}</button>}
          <small className="ca-muted">The amount replaces the calculated freight of this shipment.</small>
          <div className="lg-popbtns">
            {has && <button type="button" className="lg-btn is-light" disabled={busy} onClick={() => submit(true)}>Remove quote</button>}
            <span className="push" />
            <button type="button" className="lg-btn is-light" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="lg-btn is-primary" disabled={busy || !f.forwarder || !(num(f.amount) > 0)} onClick={() => submit(false)}>{busy ? 'Saving…' : 'Save'}</button>
          </div>
        </div>,
        document.body
      )}
    </span>
  );
});

/* Documents for this quote: the forwarder quotes of the shipments + the files uploaded here (form Logistics_Document). */
function LogisticsDocs({ data, estimateId, shipments, readOnly, onChanged, onError }) {
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ file: null, shipment: '', type: 'Packing list', from: '', amount: '' });
  const [busy, setBusy] = useState(false);
  const refOf = new Map(shipments.filter((s) => s.id).map((s, i) => [String(s.id), s.no || 'SH-' + String(i + 1).padStart(2, '0')]));
  const rows = [
    ...shipments.filter((s) => s.quoteFile).map((s) => ({ key: 'q' + s.id, kind: 'shipment', id: s.id, name: docName(s.quoteFile), ref: refOf.get(String(s.id)) || '', type: 'Forwarder quote', from: (s.forwarder || 'Forwarder') + ' · by email', amount: s.quoteAmount, date: (data.shipments.find((x) => x.id === s.id) || {}).modified || '', status: 'Received' })),
    ...(data.documents || []).map((d) => ({ key: 'd' + d.id, kind: 'document', id: d.id, name: docName(d.file) || d.type, ref: refOf.get(String(d.shipment_id)) || '', type: d.type, from: d.from, amount: d.amount, date: d.date, status: d.status || 'Filed', file: d.file }))
  ];
  const upload = () => {
    if (!f.file) return;
    setBusy(true);
    saveLogistics(estimateId, 'doc_add', { row: { shipment_id: f.shipment, type: f.type, from: f.from, amount: f.amount } })
      .then((r) => uploadLogisticsFile(r.report || 'All_Logistics_Documents', r.id, r.field || 'File_field', f.file))
      .then(() => { setAdding(false); setF({ file: null, shipment: '', type: 'Packing list', from: '', amount: '' }); onChanged(); }, onError)
      .finally(() => setBusy(false));
  };
  return (
    <div className="lg-docs">
      <div className="lg-dhead">
        <b>Documents for this quote</b><span className="ca-muted">Forwarder quotes, packing lists and anything uploaded · {rows.length} file{rows.length === 1 ? '' : 's'}</span>
        {!readOnly && data.docsReady && <button type="button" className="lg-btn is-light" onClick={() => setAdding((v) => !v)}>⤒ Upload document</button>}
      </div>
      {!data.docsReady && <div className="ca-warn">Uploading documents needs the Logistics_Document form and the function Widget.logistics_docs in Creator. Forwarder quotes still show here.</div>}
      {adding && (
        <div className="lg-dadd">
          <input type="file" onChange={(e) => setF({ ...f, file: e.target.files[0] || null })} />
          <select className="lg-sel" value={f.shipment} onChange={(e) => setF({ ...f, shipment: e.target.value })}><option value="">Shipment</option>
            {shipments.filter((s) => s.id).map((s) => <option key={s.id} value={s.id}>{refOf.get(String(s.id))} · {s.vendor}</option>)}</select>
          <select className="lg-sel" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{DOC_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          <input className="lg-in" placeholder="From" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
          <input className="lg-in lg-num" placeholder="Amount (opt.)" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <button type="button" className="lg-btn is-primary" disabled={busy || !f.file} onClick={upload}>{busy ? 'Uploading…' : 'Upload'}</button>
        </div>
      )}
      <table className="lg-table lg-dtable">
        <thead><tr><th>Document</th><th>Shipment</th><th>Type</th><th>From</th><th className="n">Amount AED</th><th>Date</th><th>Status</th><th /></tr></thead>
        <tbody>
          {!rows.length && <tr><td colSpan={8} className="ca-empty">No documents yet.</td></tr>}
          {rows.map((r) => (
            <tr key={r.key}>
              <td><b className="lg-file">{r.name}</b></td><td><b className="lg-ref">{r.ref}</b></td><td>{r.type}</td><td>{r.from}</td>
              <td className="n b">{num(r.amount) > 0 ? amount(r.amount) : '–'}</td><td>{r.date}</td>
              <td><span className={'lg-chip ' + (/received/i.test(r.status) ? 'is-ok' : 'is-info')}>{r.status}</span></td>
              <td className="n">{(r.kind === 'shipment' || r.file) && <button type="button" className="lg-btn is-light sm" onClick={() => download(estimateId, r.kind, r.id, r.name, onError)}>View</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default memo(LogisticsDocs);
