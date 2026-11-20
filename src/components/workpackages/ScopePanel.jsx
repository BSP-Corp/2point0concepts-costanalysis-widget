import { useEffect, useState } from 'react';
import DevNotice from '../common/DevNotice.jsx';
import { list, add, update, remove, currentEstimate, currentUser } from '../../api/records.js';

const SPACES = ['Boardroom', 'Meeting room', 'Huddle space', 'Training room', 'Auditorium', 'Control room', 'Multipurpose hall', 'Reception / lobby', 'Banking hall', 'Retail floor', 'Food & beverage', 'Corridor / wayfinding', 'Outdoor'];
const SECTIONS = ['Included', 'Excluded', 'Acceptance criteria'];
const today = () => new Date().toISOString().slice(0, 10);
const FIELDS = ['Room', 'Discipline', 'Type_of_Space', 'Location', 'Functionality', 'Scope_Status'];

/* Scope of Work for one work package: Work_Package_Scope (one per package and quote) + WP_Scope_Item rows. */
export default function ScopePanel({ code, name, readOnly }) {
  const est = currentEstimate();
  const [rec, setRec] = useState(null);
  const [form, setForm] = useState({ Discipline: 'AV', Scope_Status: 'Not started' });
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState({});
  const [st, setSt] = useState({ busy: true, error: '', saved: false });
  const fail = (e) => setSt({ busy: false, error: String((e && e.message) || 'Could not reach Zoho Creator'), saved: false });

  useEffect(() => {
    list('Work_Package_Scope', '(Cost_Analysis == ' + est + ')').then((rows) => {
      const r = rows.find((x) => x.Work_Package_Code === code);
      setRec(r || null);
      if (r) { setForm(Object.fromEntries(FIELDS.map((f) => [f, r[f] || '']))); return list('WP_Scope_Item', '(Scope == ' + r.ID + ')').then(setItems); }
      return null;
    }).then(() => setSt({ busy: false, error: '', saved: false }), fail);
  }, [est, code]);

  const ensure = () => (rec ? Promise.resolve(rec) : add('Work_Package_Scope', { Cost_Analysis: est, Work_Package: name, Work_Package_Code: code, ...form }).then((r) => { setRec(r); return r; }));
  const save = (status) => {
    const data = { ...form, Work_Package: name, ...(status ? { Scope_Status: status, Confirmed_By: currentUser(), Confirmed_On: today() } : {}) };
    setSt({ busy: true, error: '', saved: false });
    (rec ? update('Work_Package_Scope', rec.ID, data).then(() => setRec({ ...rec, ...data })) : ensure())
      .then(() => { if (status) setForm((f) => ({ ...f, Scope_Status: status })); setSt({ busy: false, error: '', saved: true }); }, fail);
  };
  const addItem = (sec) => {
    const text = (draft[sec] || '').trim();
    if (!text) return;
    ensure().then((r) => add('WP_Scope_Item', { Scope: r.ID, Section_field: sec, Item_Text: text, Sort_Order: items.length + 1 }))
      .then((it) => { setItems((x) => [...x, it]); setDraft((d) => ({ ...d, [sec]: '' })); }, fail);
  };
  const delItem = (id) => remove('WP_Scope_Item', id).then(() => setItems((x) => x.filter((i) => i.ID !== id)), fail);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (st.busy && !rec && !items.length && st.error === '') return <div className="sc-panel ca-muted">Loading scope…</div>;
  return (
    <div className="sc-panel">
      <div className="sc-head"><b>{code} · Scope of Work</b>
        <span className={'ca-pill ' + (form.Scope_Status === 'Confirmed' ? 'ok' : 'warn')}>{form.Scope_Status || 'Not started'}</span>
        {rec && rec.Confirmed_By && form.Scope_Status === 'Confirmed' && <span className="ca-muted">by {rec.Confirmed_By}{rec.Confirmed_On ? ' · ' + rec.Confirmed_On : ''}</span>}
        {st.error && <span className="ca-warn">{st.error}</span>}{st.saved && <span className="ca-muted">Saved</span>}
        {!readOnly && <span className="sc-act">
          <button type="button" className="ca-ghost" disabled={st.busy} onClick={() => save()}>Save draft</button>
          <button type="button" className="ca-solid" disabled={st.busy} onClick={() => save('Confirmed')}>Confirm scope</button>
        </span>}
      </div>
      <div className="sc-grid">
        <label>Room<input value={form.Room || ''} onChange={set('Room')} disabled={readOnly} /></label>
        <label>Discipline<select value={form.Discipline || 'AV'} onChange={set('Discipline')} disabled={readOnly}><option>AV</option><option>Digital Signage</option></select></label>
        <label>Type of space<select value={form.Type_of_Space || ''} onChange={set('Type_of_Space')} disabled={readOnly}><option value="">Select</option>{SPACES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Location<input value={form.Location || ''} onChange={set('Location')} disabled={readOnly} /></label>
        <label className="wide">Functionality<textarea rows={2} value={form.Functionality || ''} onChange={set('Functionality')} disabled={readOnly} /></label>
      </div>
      <div className="sc-cols">
        {SECTIONS.map((sec) => (
          <div key={sec} className="sc-col"><div className="ca-label">{sec}</div>
            <ul>{items.filter((i) => i.Section_field === sec).map((i) => (
              <li key={i.ID}><span>{i.Item_Text}</span>{!readOnly && <button type="button" className="row-tool" aria-label="Remove" onClick={() => delItem(i.ID)}>×</button>}</li>
            ))}</ul>
            {!readOnly && <div className="sc-add"><input placeholder={'Add ' + sec.toLowerCase()} value={draft[sec] || ''} onChange={(e) => setDraft((d) => ({ ...d, [sec]: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && addItem(sec)} /><button type="button" className="lg-btn" onClick={() => addItem(sec)}>+ Add</button></div>}
          </div>
        ))}
      </div>
      <DevNotice compact title="Scope with Claude" text="Suggesting inclusions, exclusions and acceptance criteria with Claude is still in development." />
    </div>
  );
}
