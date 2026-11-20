import { memo, useMemo, useState } from 'react';
import Icon from '../common/Icon.jsx';
import ScopeEditor from '../panels/ScopeEditor.jsx';
import DevNotice from '../common/DevNotice.jsx';
import { safeHtml, hasText } from '../../lib/html.js';
import { milestoneRows } from '../../lib/calc.js';
import { avCode, date } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import { payInline } from './TermsView.jsx';
import logo from '../../assets/wordmark.png';
import { saveSow } from '../../lib/sowExport.js';

const SCOPE_KEYS = ['av', 'software', 'signature', 'maintenance'];
// Section catalogue (ops-app-ux MasterSOW). live: filled from data the quote already has; dev / setup: shown as not available yet.
const SECTIONS = [
  { key: 'overview', name: 'Project overview', src: 'Auto · from all work packages', state: 'live', status: 'Auto' },
  { key: 'wp', name: 'Scope of work', src: 'Scope fields of this quote', state: 'live', status: 'Linked' },
  { key: 'cable', name: 'Cable schedule summary', src: 'Cable Schedule tab', state: 'dev', status: 'In development' },
  { key: 'log', name: 'Logistics & delivery', src: 'Summary of Logistics tab', state: 'setup', status: 'Setup pending' },
  { key: 'acc', name: 'Acceptance & sign-off', src: 'Criteria per work package scope', state: 'setup', status: 'Setup pending' },
  { key: 'pay', name: 'Payment terms', src: 'Summary & Payment Terms', state: 'live', status: 'Confirmed' },
  { key: 'gen', name: 'Terms & Conditions', src: 'Terms & Conditions tab · matches Quotation', state: 'live', status: 'Linked' },
  { key: 'app', name: 'Appendices', src: 'Attachments tab', state: 'setup', status: 'Setup pending' }
];
const PILL = { Confirmed: 'ok', Auto: 'auto', Linked: 'linked' };

function Page({ children, no, foot }) {
  return (
    <div className="ca-page">
      <img src={logo} alt="" className="ca-page-logo" />
      {children}
      <div className="ca-paper-foot"><span>www.2point0concepts.com</span>{foot && <span>{foot}</span>}{no && <span>Page {no}</span>}</div>
    </div>
  );
}

/* Master Statement of Work (ops-app-ux MasterSOW): the sections of the SOW with their numbering, and the document as it compiles.
   Live today: overview (work packages and lines), the quote's scope fields (edited here), payment terms and Terms & Conditions.
   Compile with Claude, the cable schedule, logistics, acceptance per package and attachments are not live yet (see their notes). */
function MasterSowView({ costing, deal, context, summary, wps, versionLabel, onView, scope }) {
  const money = useMoney();
  const [view, setView] = useState('doc');
  const [on, setOn] = useState(() => Object.fromEntries(SECTIONS.map((x) => [x.key, x.state === 'live'])));
  const scopes = scope.scopes.filter((x) => SCOPE_KEYS.includes(x.key));
  const terms = scope.scopes.find((x) => x.key === 'terms') || { html: '' };
  const packages = useMemo(() => {
    if (!wps) return [];
    return wps.workPackages.map((w) => ({ code: avCode(w.code), name: w.name, lines: wps.lines.filter((l) => l.workPackageId === w.id).length }));
  }, [wps]);
  const pay = useMemo(() => milestoneRows(costing.paymentTerms || [], summary.total.price), [costing.paymentTerms, summary.total.price]);
  // Numbers: included sections in order 1..n; pages: cover = 1, then one page per included section.
  let n = 0;
  const numbered = SECTIONS.map((x) => ({ ...x, no: on[x.key] && x.state === 'live' ? ++n : 0 }));
  const shown = numbered.filter((x) => x.no);
  const pageOf = (key) => 2 + shown.findIndex((x) => x.key === key);
  const foot = (deal.title || '') + ' · Statement of Work · ' + versionLabel;
  const scopeText = scopes.filter((x) => hasText(x.html));
  const [exp, setExp] = useState({ busy: '', error: '' });
  const lineCount = packages.reduce((s2, p) => s2 + p.lines, 0);
  // Same sections, numbering and content as the preview on the right.
  const model = () => ({
    title: deal.title || 'Statement of Work', foot: foot,
    meta: [versionLabel, (deal.accountName ? 'Client: ' + deal.accountName + ' · ' : '') + 'Prepared by ' + (deal.owner || context.user.name) + ' · ' + date(new Date().toISOString())],
    toc: shown.map((x) => [x.no, x.name]),
    sections: shown.map((x) => ({ no: x.no, name: x.name, blocks:
      x.key === 'overview' ? [{ p: '2Point0 Concepts will design, supply, install and commission the systems for ' + (deal.accountName || 'the client') + (deal.site ? ' at ' + deal.site : '') + '. The work is delivered as ' + packages.length + ' work package' + (packages.length === 1 ? '' : 's') + ' covering ' + lineCount + ' BOQ lines.' },
        { table: { head: ['WP', 'Work package', 'Lines'], right: [2], widths: [70, 343, 90], rows: packages.map((p) => [p.code, p.name, p.lines]) } }]
      : x.key === 'wp' ? (scopeText.length ? scopeText.flatMap((sc, i) => [{ sub: x.no + '.' + (i + 1) + ' ' + sc.title }, { html: safeHtml(sc.html) }]) : [{ p: 'No scope written yet.' }])
      : x.key === 'pay' ? [{ table: { head: ['Milestone', 'Terms', '%', 'Amount (' + money.code + ')'], right: [2, 3], widths: [130, 213, 50, 110],
        rows: [...pay.rows.map((r) => [r.name, r.terms, (Number(r.percentage) || 0) + '%', money.fmt(r.amount)]), { total: true, cells: ['Contract value (excl. VAT)', '', pay.pct + '%', money.fmt(pay.amount)] }] } }]
      : x.key === 'gen' ? [...(payInline(costing, summary) ? [{ p: 'Payment Terms: ' + payInline(costing, summary) }] : []), hasText(terms.html) ? { html: safeHtml(terms.html) } : { p: 'No terms written yet.' }]
      : [] }))
  });
  const doExport = (kind) => {
    setExp({ busy: kind, error: '' });
    setTimeout(() => {
      try { saveSow(model(), kind, 'SOW-' + String(deal.title || 'project').replace(/[^a-z0-9]+/gi, '-') + '-' + String(versionLabel).replace(/[^a-z0-9.]+/gi, '-')); setExp({ busy: '', error: '' }); }
      catch (e) { console.error('[cost-analysis] SOW export failed', e); setExp({ busy: '', error: 'Export failed. Please try again.' }); }
    }, 30);
  };
  return (
    <section className="ca-card">
      <div className="ca-bar">
        <button type="button" className="ca-ghost" onClick={() => onView('wps')}>← Work Packages</button>
        <h2>Master Statement of Work</h2><span className="ca-bar-sep" /><span className="ca-bar-sub">Not compiled yet · {deal.title} · {versionLabel}</span>
        <span className="ca-seg">
          {[['doc', 'Document'], ['tc', 'Terms & Conditions'], ['att', 'Attachments']].map(([k, l]) => (
            <button key={k} type="button" className={view === k ? 'on' : ''} aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>
          ))}
        </span>
        {exp.error && <span className="ca-warn push">{exp.error}</span>}
        <button type="button" className={'ca-ghost' + (exp.error ? '' : ' push')} disabled={!!exp.busy || !shown.length} onClick={() => doExport('pdf')}><Icon name="download" size={11} />{exp.busy === 'pdf' ? 'Preparing…' : 'Export PDF'}</button>
        <button type="button" className="ca-ghost" disabled={!!exp.busy || !shown.length} onClick={() => doExport('word')}><Icon name="download" size={11} />{exp.busy === 'word' ? 'Preparing…' : 'Export Word'}</button>
        <button type="button" className="ca-solid" disabled title="Compile with Claude is still in development"><Icon name="file" size={11} />Compile with Claude</button>
      </div>
      {view === 'doc' && (
        <div className="ca-sow">
          <div className="ca-sow-left">
            <DevNotice compact title="Compile with Claude" text="Writing the project overview and compiling every package with Claude is still in development. The document on the right is built from this quote's data." />
            <div className="ca-sow-secs">
              <div className="ca-sub-head"><b>Sections</b><span className="ca-muted">{shown.length} of {SECTIONS.length} included</span></div>
              {numbered.map((x) => (
                <div key={x.key} className={'ca-sec' + (x.state === 'live' ? '' : ' off')}>
                  <input type="checkbox" aria-label={'Include ' + x.name} checked={!!on[x.key] && x.state === 'live'} disabled={x.state !== 'live'} onChange={() => setOn((o) => ({ ...o, [x.key]: !o[x.key] }))} />
                  <span className="ca-sec-no">{x.no || '–'}</span>
                  <span className="ca-sec-txt"><b>{x.name}</b><i>{x.src}</i></span>
                  <span className={'ca-pill ' + (PILL[x.status] || 'warn')}>{x.status}</span>
                </div>
              ))}
            </div>
            <div className="ca-sub-head"><b>Scope of work</b><span className="ca-muted">Customer-facing scope printed in the SOW and the quotation</span></div>
            <ScopeEditor only={SCOPE_KEYS} {...scope} />
          </div>
          <div className="ca-preview">
            <div className="ca-page cover">
              <img src={logo} alt="2.0 Concepts" className="ca-page-logo big" />
              <div className="ca-cover-kick">MASTER STATEMENT OF WORK</div>
              <div className="ca-cover-title">{deal.title}</div>
              <div className="ca-cover-meta">{versionLabel}</div>
              <div className="ca-cover-meta">{deal.accountName ? 'Client: ' + deal.accountName + ' · ' : ''}Prepared by {deal.owner || context.user.name} · {date(new Date().toISOString())}</div>
              <div className="ca-toc"><b>Contents</b>{shown.map((x) => <div key={x.key}><span>{x.no}</span><span>{x.name}</span><i>p. {pageOf(x.key)}</i></div>)}</div>
              <div className="ca-paper-foot"><span>www.2point0concepts.com</span></div>
            </div>
            {shown.map((x) => (
              <Page key={x.key} no={pageOf(x.key)} foot={foot}>
                <h3 className="ca-doc-h">{x.no}. {x.name}</h3>
                <span className="ca-doc-tag">{x.src.toUpperCase()}</span>
                {x.key === 'overview' && <>
                  <p>2Point0 Concepts will design, supply, install and commission the systems for {deal.accountName || 'the client'}{deal.site ? ' at ' + deal.site : ''}. The work is delivered as {packages.length} work package{packages.length === 1 ? '' : 's'} covering {packages.reduce((s, p) => s + p.lines, 0)} BOQ lines.</p>
                  <table className="ca-doc-table"><thead><tr><th>WP</th><th>Work package</th><th className="n">Lines</th></tr></thead>
                    <tbody>{packages.map((p) => <tr key={p.code}><td className="wp">{p.code}</td><td>{p.name}</td><td className="n">{p.lines}</td></tr>)}</tbody></table>
                </>}
                {x.key === 'wp' && (scopeText.length ? scopeText.map((s, i) => (
                  <div key={s.key}><div className="ca-doc-sub">{x.no}.{i + 1} {s.title}</div><div className="ca-doc-body" dangerouslySetInnerHTML={{ __html: safeHtml(s.html) }} /></div>
                )) : <p className="ca-paper-empty">No scope written yet.</p>)}
                {x.key === 'pay' && (
                  <table className="ca-doc-table"><thead><tr><th>Milestone</th><th>Terms</th><th className="n">%</th><th className="n">Amount ({money.code})</th></tr></thead>
                    <tbody>
                      {pay.rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.terms}</td><td className="n">{Number(r.percentage) || 0}%</td><td className="n">{money.fmt(r.amount)}</td></tr>)}
                      <tr className="tot"><td colSpan={2}>Contract value (excl. VAT)</td><td className="n">{pay.pct}%</td><td className="n">{money.fmt(pay.amount)}</td></tr>
                    </tbody></table>
                )}
                {x.key === 'gen' && <>
                  {payInline(costing, summary) && <ul className="ca-paper-list"><li><b>Payment Terms: </b>{payInline(costing, summary)}</li></ul>}
                  {hasText(terms.html) ? <div className="ca-doc-body" dangerouslySetInnerHTML={{ __html: safeHtml(terms.html) }} /> : <p className="ca-paper-empty">No terms written yet.</p>}
                </>}
              </Page>
            ))}
          </div>
        </div>
      )}
      {view === 'tc' && (
        <div className="ca-pad">
          <div className="ca-strip"><span className="ca-pill linked">⇄ Linked to Quotation {versionLabel} · edits update both</span>
            <button type="button" className="ca-link" onClick={() => onView('terms')}>Edit on Terms &amp; Conditions ↗</button></div>
          <div className="ca-page inline">{hasText(terms.html) ? <div className="ca-doc-body" dangerouslySetInnerHTML={{ __html: safeHtml(terms.html) }} /> : <p className="ca-paper-empty">No terms written yet.</p>}</div>
        </div>
      )}
      {view === 'att' && (
        <div className="ca-pad">
          <DevNotice tone="setup" title="Attachments" text="Specifications, drawings and other documents bound into the SOW as appendices open here once the SOW Attachment form is added in Zoho Creator." />
        </div>
      )}
    </section>
  );
}
export default memo(MasterSowView);
