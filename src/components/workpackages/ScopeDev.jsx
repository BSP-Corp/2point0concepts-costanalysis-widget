import { useEffect, useState } from 'react';
import DevNotice from '../common/DevNotice.jsx';

/* Scope of Work per work package — development preview of the ops-app-ux "Scope of Work" screen.
   Everything stays in this screen only: nothing is saved to Zoho Creator, files are not uploaded and Claude is not connected yet. */
const SPACES = ['Boardroom', 'Meeting room', 'Huddle space', 'Training room', 'Auditorium', 'Control room', 'Multipurpose hall', 'Reception / lobby', 'Banking hall', 'Retail floor', 'Food & beverage', 'Corridor / wayfinding', 'Outdoor'];
const DEV = 'In development: not available yet';
const Spark = ({ s = 13 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" /></svg>;
const X = ({ s = 12 }) => <svg width={s} height={s} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>;
const DocIco = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>;
const size = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const ext = (n) => (String(n).split('.').pop() || '').toUpperCase().slice(0, 4);

function List({ title, items, setItems, numbered, addLabel }) {
  const [draft, setDraft] = useState('');
  const add = () => { const t = draft.trim(); if (t) { setItems((x) => [...x, t]); setDraft(''); } };
  return (
    <div className="sd-list">
      {title && <h3>{title}</h3>}
      {items.map((t, i) => (
        <div key={i} className="sd-row">{numbered && <span className="sd-n">{i + 1}</span>}<span className="sd-t">{t}</span>
          <button type="button" className="sd-x" aria-label="Remove" onClick={() => setItems((x) => x.filter((_, j) => j !== i))}><X s={14} /></button></div>
      ))}
      <input className="sd-add" placeholder={addLabel} aria-label={addLabel} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} onBlur={add} />
    </div>
  );
}

export default function ScopeDev({ code, name, onClose }) {
  const [room, setRoom] = useState(name || '');
  const [disc, setDisc] = useState('AV');
  const [type, setType] = useState(SPACES[0]);
  const [docs, setDocs] = useState([]);
  const [inc, setInc] = useState([]);
  const [exc, setExc] = useState([]);
  const [crit, setCrit] = useState([]);
  const [summary, setSummary] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const onDocs = (e) => { const f = [...(e.target.files || [])].map((x) => ({ name: x.name, size: size(x.size), ext: ext(x.name) })); setDocs((d) => [...d, ...f]); e.target.value = ''; };
  const discName = disc === 'AV' ? 'Audio Visual' : 'Digital Signage';
  const text = [code + ' · ' + room + ' — Scope of Work', discName + ' · ' + type, '', '1. Functionality', summary || '-', '', '2. Included', ...inc.map((t) => '• ' + t), '', '3. Excluded', ...exc.map((t) => '• ' + t), '', '4. Acceptance criteria', ...crit.map((t, i) => i + 1 + '. ' + t), '', '5. Reference documents', ...docs.map((d) => '– ' + d.name)].join('\n');
  const copy = () => { const done = () => { setCopied(true); setTimeout(() => setCopied(false), 1500); }; (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(done, done); };

  return (
    <div className="sd-overlay" role="dialog" aria-modal="true" aria-label={code + ' Scope of Work'}>
      <div className="sd-wrap">
        <DevNotice title="Scope of Work" text="This screen is a preview. Nothing here is saved to Zoho Creator yet, documents are not uploaded and Claude is not connected." />
        <div className="sd-cols">
          <div className="sd-main">
            <div className="sd-band">
              <button type="button" className="sd-back" onClick={onClose}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>Work Packages</button>
              <span className="sd-sep" /><b>{code}</b><b className="sd-room">{room}</b><span className="sd-sep" /><h1>Scope of Work</h1>
              <span className="sd-assist" title={DEV}><Spark s={14} />Claude assist · in development</span>
            </div>
            <div className="sd-body">
              <section className="sd-sec">
                <div className="sd-h"><h2>Documents &amp; images</h2><span>Floor plans, DWG / DXF drawings, client specs, BOQs, renders and site photos. Claude reads them to draft this scope.</span></div>
                <div className="sd-docs">
                  {docs.map((d, i) => (
                    <div key={i} className="sd-doc"><span className={'sd-badge ' + (d.ext === 'PDF' ? 'pdf' : d.ext === 'DWG' || d.ext === 'DXF' ? 'dwg' : '')}>{d.ext}</span>
                      <span className="sd-dn">{d.name}</span><span className="sd-ds">{d.size}</span><span className="sd-st">Not uploaded · preview</span>
                      <button type="button" className="sd-x" aria-label="Remove document" onClick={() => setDocs((x) => x.filter((_, j) => j !== i))}><X /></button></div>
                  ))}
                  <div className="sd-docbar">
                    <label className="sd-upload"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" /></svg>Add documents, images or schematics
                      <input type="file" multiple accept=".dwg,.dxf,.pdf,.doc,.docx,.xls,.xlsx,image/*" onChange={onDocs} /></label>
                    <span className="sd-hint">DWG, DXF, PDF, Word, Excel, JPG, PNG</span>
                    <button type="button" className="sd-grad" disabled title={DEV}><Spark />Draft full scope from documents</button>
                  </div>
                </div>
              </section>
              <section className="sd-grid3">
                <label className="sd-f">Room<input value={room} onChange={(e) => setRoom(e.target.value)} /></label>
                <div className="sd-f"><span>Discipline</span><div className="sd-seg" role="group" aria-label="Discipline">
                  {['AV', 'Digital Signage'].map((d) => <button key={d} type="button" aria-pressed={disc === d} className={disc === d ? 'on' : ''} onClick={() => setDisc(d)}>{d}</button>)}</div></div>
                <label className="sd-f">Type of space<select value={type} onChange={(e) => setType(e.target.value)}>{SPACES.map((s) => <option key={s}>{s}</option>)}</select></label>
              </section>
              <section className="sd-grid2">
                <List title="Included" items={inc} setItems={setInc} addLabel="+ Add" />
                <List title="Excluded" items={exc} setItems={setExc} addLabel="+ Add" />
              </section>
              <section className="sd-sec0">
                <div className="sd-h"><h2>Acceptance criteria</h2><button type="button" className="sd-suggest" disabled title={DEV}>Suggest with Claude</button></div>
                <List items={crit} setItems={setCrit} numbered addLabel="+ Add a pass condition" />
              </section>
              <section className="sd-sec">
                <div className="sd-h"><h2>Functionality</h2><span>Write it with Claude from the room, type of space and documents</span></div>
                <div className="sd-fn">
                  <div className="sd-stmt"><span>FUNCTIONALITY STATEMENT · GOES IN THE SOW</span>
                    <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What the space needs to do, e.g. board meetings, Teams calls, wireless share, simple control" aria-label="Functionality statement" /></div>
                  <div className="sd-composer" title={DEV}><textarea rows={2} disabled placeholder="Ask Claude to write it… (in development)" aria-label="Message Claude" />
                    <div className="sd-cbar"><span>Context:</span><i>{room || 'Room'}</i><i>{type}</i><i>{docs.length} documents</i><button type="button" className="sd-send" disabled aria-label="Send to Claude">↑</button></div></div>
                </div>
              </section>
            </div>
            <div className="sd-foot">
              <button type="button" className="sd-pill soft" disabled title={DEV}><DocIco />Generate SOW page</button>
              <button type="button" className="sd-pill" disabled title={DEV}>Save draft</button>
              <button type="button" className="sd-pill grad" disabled title={DEV}>Confirm scope</button>
            </div>
          </div>
          <aside className="sd-doccard" aria-label="Scope of Work output">
            <div className="sd-dh"><span className="sd-di"><DocIco /></span>
              <div className="sd-dt"><b>{code} · {room} — Scope of Work</b><span>Document · updates as you edit · Preview</span></div>
              <span className="sd-da"><button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button><button type="button" disabled title={DEV}>Download</button><button type="button" className="g" disabled title={DEV}>Master SOW</button></span></div>
            <div className="sd-paper">
              <div className="sd-eb">2POINT0 CONCEPTS · WORK PACKAGE {code}</div>
              <h2>{room || 'Room'}</h2><div className="sd-sub">{discName} · {type}</div>
              <h3>1. Functionality</h3>{summary ? <p>{summary}</p> : <p className="sd-empty">Not written yet.</p>}
              <h3>2. Included</h3>{inc.length ? inc.map((t, i) => <p key={i} className="sd-b inc">{t}</p>) : <p className="sd-empty">Nothing yet.</p>}
              <h3>3. Excluded</h3>{exc.length ? exc.map((t, i) => <p key={i} className="sd-b exc">{t}</p>) : <p className="sd-empty">Nothing yet.</p>}
              <h3>4. Acceptance criteria</h3>{crit.length ? crit.map((t, i) => <p key={i} className="sd-num"><span>{i + 1}.</span>{t}</p>) : <p className="sd-empty">Nothing yet.</p>}
              <h3>5. Reference documents</h3>{docs.length ? docs.map((d, i) => <p key={i} className="sd-ref">{d.name}</p>) : <p className="sd-empty">No documents added.</p>}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
