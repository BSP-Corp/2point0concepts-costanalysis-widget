import { memo, useEffect, useState } from 'react';
import DevNotice from '../common/DevNotice.jsx';
import { milestoneRows } from '../../lib/calc.js';
import { getTerms, saveTerms } from '../../api/source.js';
import { saveTermsPdf } from '../../lib/termsPdf.js';
import logo from '../../assets/wordmark.png';

// "40% Advance On signing · 20% Delivery …" — the Payment Terms line linked from Summary & Payment Terms.
export const payInline = (costing, summary) => {
  const m = milestoneRows(costing.paymentTerms || [], summary.total.grand != null ? summary.total.grand : summary.total.price);
  return m.rows.length ? m.rows.map((r) => [(Number(r.percentage) || 0) + '%', r.name, r.terms].filter((x) => String(x || '').trim()).join(' ')).join(' · ') + '.' : '';
};

const KIND = { Paragraph: 'para', 'Sub-heading': 'sub', Item: 'item', Linked: 'pay' };
const TYPE = { para: 'Paragraph', sub: 'Sub-heading', item: 'Item', pay: 'Linked' };
const val = (v) => (v && typeof v === 'object' ? v.display_value || v.zc_display_value || '' : v == null ? '' : String(v));
const PARTY = { '2point0': '2point0 Concepts: ', Client: 'Client / Contractor: ' };

/* Terms_Lines / Payment_Terms_Input_Template rows → sections, ordered like Estimate.Create_Payment_Terms:
   section = first appearance of its Section Name, then Sort, then row order. */
function toSections(rows) {
  const secs = [];
  const at = new Map();
  // Sort column first (1.1, 1.2 … 2.1), then the row order; sections follow in the order they appear.
  (rows || []).map((r, i) => ({ r, i })).sort((a, b) => (Number(a.r.Sort) || 0) - (Number(b.r.Sort) || 0) || a.i - b.i).forEach(({ r }, i) => {
    const title = val(r.Name).trim() || 'General';
    const key = title.toUpperCase();
    if (!at.has(key)) { at.set(key, secs.length); secs.push({ title, rows: [] }); }
    secs[at.get(key)].rows.push({ id: r.ID ? String(r.ID) : '', k: KIND[val(r.Type_field)] || 'item', party: val(r.Party), label: val(r.Label), text: val(r.Description), sort: Number(r.Sort) || 0, i });
  });
  secs.forEach((s) => s.rows.sort((a, b) => a.sort - b.sort || a.i - b.i));
  return secs;
}
export const fromReply = (r) => ({ notes: val(r.notes), intro: val(r.intro), secs: toSections(r.rows) });
// Combined plain text for the Estimate's Terms and Conditions (multi-line) field — same numbering as the output.
export const combinedText = (doc, pay) => [doc.notes && 'Notes\n' + doc.notes, doc.intro, ...doc.secs.map((sc, i) => {
  let item = 0;
  return [(i + 1) + '. ' + String(sc.title || '').toUpperCase(), ...sc.rows.filter((r) => r.k === 'pay' || String(r.text || '').trim() || r.label).map((r) => (r.k === 'sub' || r.k === 'para' ? r.text
    : (i + 1) + '.' + ++item + ' ' + (r.k === 'pay' ? (r.label || 'Payment Terms') + ': ' + pay : (PARTY[r.party] || '') + (r.label ? r.label + ': ' : '') + r.text)))].join('\n');
})].filter(Boolean).join('\n\n');
// Sections → Terms_Lines rows (Sort = position inside its section, so the order is kept on reload).
// Sort = section.position (1.1, 1.2 … 2.1) so the saved order reloads the same.
const toRows = (secs) => secs.flatMap((s, i) => s.rows.map((r, j) => ({ Name: s.title, Type_field: TYPE[r.k], Party: r.party || '', Label: r.label || '', Description: r.text || '', Sort: Number((i + 1) + '.' + String(j + 1).padStart(2, '0')), ID: r.id && /^\d+$/.test(r.id) ? r.id : '' })));   // ID → the row is updated in place
const blank = (k) => ({ id: '', k, party: '', label: '', text: '' });

/* Terms & Conditions (ops-app-ux TermsConditions): input on the left, the page as it appears on the Quotation on the right.
   Source: the Estimate's Payment Terms record (Terms_Lines); without one, the template in Developer Parameters
   (Payment_Terms_Input_Template). Save writes the Payment Terms record of this quote. Numbering: 1., 1.1, 1.2 … 2.1 … */
function TermsView({ costing, summary, versionLabel, onView, scope }) {
  const estId = String(costing.currentVersionId || '');
  const editable = !!scope.editable && !scope.locked;
  const pay = payInline(costing, summary);
  const [doc, setDoc] = useState(null);         // {notes, intro, secs}
  const [rec, setRec] = useState(null);         // Payment Terms record ({ID}) or null (from template)
  const [st, setSt] = useState({ loading: true, error: '', saving: false, dirty: false, msg: '' });

  const load = (action) => getTerms(estId, action);
  useEffect(() => {
    let alive = true;
    setSt({ loading: true, error: '', saving: false, dirty: false, msg: '' });
    load('get')
      .then((r) => { if (alive) { setRec(r.source === 'estimate' ? { ID: r.id } : null); setDoc(fromReply(r)); setSt((s) => ({ ...s, loading: false })); } })
      .catch((e) => { console.error('[cost-analysis] terms & conditions', e); if (alive) setSt((s) => ({ ...s, loading: false, error: 'Terms & Conditions could not be loaded. Check that the Custom API Widget_Terms (Widget.terms) is created.' })); });
    return () => { alive = false; };
  }, [estId]);   // eslint-disable-line react-hooks/exhaustive-deps

  const edit = (fn) => setDoc((d) => { const n = JSON.parse(JSON.stringify(d)); fn(n); return n; });
  const change = (fn) => { edit(fn); setSt((s) => ({ ...s, dirty: true, msg: '' })); };
  const reset = () => load('template').then((r) => { setDoc(fromReply(r)); setSt((s) => ({ ...s, dirty: true, msg: 'Template loaded. Save to apply it to this quote.' })); })
    .catch(() => setSt((s) => ({ ...s, msg: 'The template could not be loaded.' })));
  const save = () => {
    setSt((s) => ({ ...s, saving: true, msg: '' }));
    saveTerms(estId, { notes: doc.notes, intro: doc.intro, rows: toRows(doc.secs), combined: combinedText(doc, pay) })
      .then((r) => load('get').then((g) => { setRec({ ID: r.id }); setDoc(fromReply(g)); }, () => setRec({ ID: r.id })))   // reload: new rows get their IDs
      .then(() => setSt((s) => ({ ...s, saving: false, dirty: false, msg: 'Saved ✓ · Terms and Conditions field updated' })))
      .catch((e) => { console.error('[cost-analysis] save terms & conditions', e); setSt((s) => ({ ...s, saving: false, msg: 'Could not save. Please try again.' })); });
  };
  const exportPdf = () => { try { saveTermsPdf(doc, pay, versionLabel); } catch (e) { console.error('[cost-analysis] T&C PDF', e); setSt((s) => ({ ...s, msg: 'PDF could not be created.' })); } };

  const ro = !editable;
  return (
    <div className="ca-tc">
      <section className="ca-card tc-in" aria-labelledby="tch">
        <div className="ca-bar tc-bar"><h2 id="tch">Terms &amp; Conditions · input</h2>
          <label className="tc-tpl">Template <select aria-label="Template" disabled><option>Developer Parameters</option></select></label>
          <span className="tc-acts">
            <button type="button" className="tc-ghost" onClick={reset} disabled={ro || st.loading || st.saving}>Reset to template</button>
            <button type="button" className="tc-save" onClick={save} disabled={ro || !doc || st.saving || !st.dirty}>{st.saving ? 'Saving…' : 'Save'}</button>
          </span>
        </div>
        <div className="ca-strip"><span className="ca-pill linked">⇄ Used in</span>Quotation {versionLabel} and Master Statement of Work.
          {rec ? ' Saved on this quote.' : ' From the Developer Parameters template (not saved on this quote yet).'}
          {st.msg && <b className="tc-msg">{st.msg}</b>}
          {ro && <span className="ca-muted"> · {scope.locked ? 'Approved version · read-only' : 'Read-only'}</span>}</div>
        <div className="ca-pad tc-dev"><DevNotice compact title="Templates" text="More templates (Digital Signage · UAE, AV · KSA, AMC / Service), and Save as template are still in development." /></div>
        {st.loading && <p className="ca-note">Loading Terms &amp; Conditions…</p>}
        {st.error && <p className="ca-warn">{st.error}</p>}
        {doc && (
          <>
            <div className="tc-field"><span>Notes</span><textarea rows={2} value={doc.notes} readOnly={ro} aria-label="Notes" onChange={(e) => change((n) => { n.notes = e.target.value; })} /></div>
            <div className="tc-field"><span>Introduction</span><textarea rows={2} value={doc.intro} readOnly={ro} aria-label="Introduction" onChange={(e) => change((n) => { n.intro = e.target.value; })} /></div>
            {doc.secs.map((sc, i) => {
              let item = 0;
              return (
                <div key={i} className="tc-sec">
                  <div className="tc-sec-h"><span className="tc-n">{i + 1}.</span>
                    <input value={sc.title} readOnly={ro} aria-label="Section title" onChange={(e) => change((n) => { n.secs[i].title = e.target.value; })} />
                    {!ro && <>
                      <button type="button" aria-label="Move up" onClick={() => change((n) => { if (i > 0) [n.secs[i - 1], n.secs[i]] = [n.secs[i], n.secs[i - 1]]; })}>↑</button>
                      <button type="button" aria-label="Move down" onClick={() => change((n) => { if (i < n.secs.length - 1) [n.secs[i + 1], n.secs[i]] = [n.secs[i], n.secs[i + 1]]; })}>↓</button>
                      <button type="button" className="tc-x" aria-label="Remove section" onClick={() => change((n) => { n.secs.splice(i, 1); })}>×</button>
                    </>}
                  </div>
                  {sc.rows.map((r, j) => {
                    const no = r.k === 'item' || r.k === 'pay' ? i + 1 + '.' + ++item : '';
                    return (
                      <div key={j} className={'tc-row' + (r.k === 'sub' ? ' sub' : '')}>
                        <span className="tc-no">{no}</span>
                        {r.k === 'sub' && <><span className="tc-k">Sub-heading</span><input className="b" value={r.text} readOnly={ro} aria-label="Sub-heading" onChange={(e) => change((n) => { n.secs[i].rows[j].text = e.target.value; })} /></>}
                        {r.k === 'para' && <><span className="tc-k">Paragraph</span><textarea rows={1} value={r.text} readOnly={ro} aria-label="Paragraph" onChange={(e) => change((n) => { n.secs[i].rows[j].text = e.target.value; })} /></>}
                        {r.k === 'item' && <>
                          <select value={r.party} disabled={ro} aria-label="Responsible" onChange={(e) => change((n) => { n.secs[i].rows[j].party = e.target.value; })}><option value="">—</option><option value="2point0">2point0</option><option value="Client">Client</option></select>
                          <input className="b tc-label" placeholder="Label (bold)" value={r.label} readOnly={ro} aria-label="Label" onChange={(e) => change((n) => { n.secs[i].rows[j].label = e.target.value; })} />
                          <textarea rows={1} value={r.text} readOnly={ro} aria-label="Text" onChange={(e) => change((n) => { n.secs[i].rows[j].text = e.target.value; })} />
                        </>}
                        {r.k === 'pay' && <><span className="tc-k ok">Linked</span><span className="tc-pay"><b>{r.label || 'Payment Terms'}</b> · pulled from Summary &amp; Payment Terms: {pay || 'no milestones yet'}</span>
                          <button type="button" className="ca-link" onClick={() => onView('summary')}>Edit ↗</button></>}
                        {!ro && <button type="button" className="tc-x" aria-label="Remove row" onClick={() => change((n) => { n.secs[i].rows.splice(j, 1); })}>×</button>}
                      </div>
                    );
                  })}
                  {!ro && <div className="tc-adds">
                    <button type="button" onClick={() => change((n) => { n.secs[i].rows.push(blank('item')); })}>+ Item</button>
                    <button type="button" onClick={() => change((n) => { n.secs[i].rows.push(blank('sub')); })}>+ Sub-heading</button>
                    <button type="button" onClick={() => change((n) => { n.secs[i].rows.push(blank('para')); })}>+ Paragraph</button>
                  </div>}
                </div>
              );
            })}
            {!ro && <div className="tc-addsec"><button type="button" onClick={() => change((n) => { n.secs.push({ title: 'New section', rows: [blank('item')] }); })}>+ Add section</button></div>}
          </>
        )}
      </section>
      <aside className="ca-paper-wrap">
        <div className="ca-paper-bar"><b>Output · as it appears on the Quotation</b><button type="button" className="tc-pdf" onClick={exportPdf} disabled={!doc}>Export PDF</button></div>
        <div className="ca-paper">
          <img src={logo} alt="2.0 Concepts — Audio Visual Architects" className="ca-paper-logo" />
          {doc && doc.notes && <><div className="tc-o-sm">Notes</div><p className="tc-o-p">{doc.notes}</p></>}
          <div className="ca-paper-h">Terms &amp; Conditions</div>
          {doc && doc.intro && <p className="tc-o-p">{doc.intro}</p>}
          {doc && doc.secs.map((sc, i) => {
            let item = 0;
            const rows = sc.rows.filter((r) => r.k === 'pay' || String(r.text || '').trim() || r.label);
            return (
              <div key={i} className="tc-o-sec">
                <div className="tc-o-h">{i + 1}. {String(sc.title || '').toUpperCase()}</div>
                {rows.map((r, j) => (r.k === 'sub' ? <div key={j} className="tc-o-sub">{r.text}</div>
                  : r.k === 'para' ? <p key={j} className="tc-o-p">{r.text}</p>
                    : <p key={j} className="tc-o-item"><span>{i + 1}.{++item}</span><span>{r.k === 'pay' ? <><b>{r.label || 'Payment Terms'}: </b>{pay}</> : <><b>{(PARTY[r.party] || '') + (r.label ? r.label + ': ' : '')}</b>{r.text}</>}</span></p>))}
              </div>
            );
          })}
          {doc && !doc.secs.length && <p className="ca-paper-empty">No terms yet.</p>}
          <div className="ca-paper-foot"><span>www.2point0concepts.com</span><span>{versionLabel} · Terms &amp; Conditions</span></div>
        </div>
      </aside>
    </div>
  );
}
export default memo(TermsView);
