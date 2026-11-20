import { memo } from 'react';
import ScopeEditor from '../panels/ScopeEditor.jsx';
import DevNotice from '../common/DevNotice.jsx';
import { safeHtml, hasText } from '../../lib/html.js';
import { milestoneRows } from '../../lib/calc.js';
import logo from '../../assets/wordmark.png';

// "40% Advance On signing · 20% Delivery …" — the Payment Terms line linked from Summary & Payment Terms.
export const payInline = (costing, summary) => {
  const m = milestoneRows(costing.paymentTerms || [], summary.total.grand != null ? summary.total.grand : summary.total.price);
  return m.rows.length ? m.rows.map((r) => [(Number(r.percentage) || 0) + '%', r.name, r.terms].filter((x) => String(x || '').trim()).join(' ')).join(' · ') + '.' : '';
};

/* Terms & Conditions (ops-app-ux TermsConditions): input on the left, the page as it appears on the Quotation on the right.
   The text is the quote's Terms and Conditions field (saved with Update Changes); Payment Terms are linked from the Summary tab.
   Document templates (choose / reset / save as template) belong to Consolidated Document Templates — in development. */
function TermsView({ costing, summary, versionLabel, onView, scope }) {
  const terms = scope.scopes.find((x) => x.key === 'terms') || { html: '' };
  const pay = payInline(costing, summary);
  return (
    <div className="ca-tc">
      <section className="ca-card">
        <div className="ca-bar"><h2>Terms &amp; Conditions · input</h2></div>
        <div className="ca-strip"><span className="ca-pill linked">⇄ Used in</span>Quotation {versionLabel} and Master Statement of Work · Terms &amp; Conditions. Edits here update both.</div>
        <div className="ca-pad">
          <DevNotice compact title="Document templates" text="Choosing a template (Standard AV · UAE, Digital Signage · UAE, AV · KSA, AMC / Service), Reset to template and Save as template are part of Consolidated Document Templates, which is still in development." />
          <div className="ca-tc-pay"><span className="ca-pill linked">Linked</span><b>Payment Terms</b> · pulled from Summary &amp; Payment Terms: {pay || 'no milestones yet'}
            <button type="button" className="ca-link" onClick={() => onView('summary')}>Edit ↗</button></div>
          <div className="ca-label">Terms &amp; Conditions</div>
          <ScopeEditor only={['terms']} {...scope} />
        </div>
      </section>
      <aside className="ca-paper-wrap">
        <div className="ca-paper-bar"><b>Output · as it appears on the Quotation</b></div>
        <div className="ca-paper">
          <img src={logo} alt="2.0 Concepts — Audio Visual Architects" className="ca-paper-logo" />
          <div className="ca-paper-h">Terms &amp; Conditions</div>
          {pay && <ul className="ca-paper-list"><li><b>Payment Terms: </b>{pay}</li></ul>}
          {hasText(terms.html) ? <div className="ca-paper-body" dangerouslySetInnerHTML={{ __html: safeHtml(terms.html) }} />
            : <p className="ca-paper-empty">No terms written yet.</p>}
          <div className="ca-paper-foot"><span>www.2point0concepts.com</span><span>{versionLabel} · Terms &amp; Conditions</span></div>
        </div>
      </aside>
    </div>
  );
}
export default memo(TermsView);
