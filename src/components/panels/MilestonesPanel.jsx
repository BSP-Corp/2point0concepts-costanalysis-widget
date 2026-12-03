import { memo, useMemo, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { MILESTONE_ACCENTS } from '../../config/constants.js';
import { milestoneRows } from '../../lib/calc.js';
import { useMoney } from '../../lib/money.js';

/* Payment milestones of the opened quote. Editable (name, %, terms, add / remove) while the quote is open and not approved;
   amounts follow % × quote value incl. tax. Edits are unsaved changes, saved into this quote with Update Changes. */
function MilestonesPanel({ costing, summary, ms }) {
  const money = useMoney();
  const currency = money.code;
  const price = summary.total.grand != null ? summary.total.grand : summary.total.price;   // total price + tax
  const terms = ms ? ms.terms : costing.paymentTerms;
  const editable = !!ms && ms.editable;
  const m = useMemo(() => milestoneRows(terms, price), [terms, price]);
  const hwCost = (summary.rows.find((r) => r.category === 'Hardware') || { cost: 0 }).cost;
  const first = m.rows[0] ? m.rows[0].amount : 0;
  const badPct = m.rows.some((r) => !(Number(r.percentage) > 0));
  const [addAlert, setAddAlert] = useState(false);
  const over = m.pct > 100;
  const set = (i, field, value) => ms.onChange(terms.map((t, x) => (x === i ? { ...t, [field]: value } : t)));
  const add = () => {
    if (m.pct >= 100) { setAddAlert(true); return; }   // already 100%: warn instead of adding a 0% milestone
    setAddAlert(false);
    addRow();
  };
  const addRow = () => ms.onChange([...terms, { id: 'new-' + Date.now(), milestone: terms.length + 1, name: 'Milestone ' + (terms.length + 1), percentage: Math.max(0, Math.round((100 - m.pct) * 100) / 100), terms: '' }]);
  const remove = (i) => ms.onChange(terms.filter((t, x) => x !== i));
  const missingTerms = m.rows.some((r) => !String(r.terms || '').trim());
  const warn = !m.rows.length ? ''
    : over ? 'Milestones total ' + m.pct + '%, which exceeds 100% by ' + Math.round((m.pct - 100) * 100) / 100 + '%. Reduce a percentage to continue.'
      : addAlert ? 'Milestones already total 100%. Reduce an existing percentage before adding another milestone.'
        : m.pct !== 100 ? 'Milestones total ' + m.pct + '%; they must total 100%.'
          : badPct ? 'Every milestone needs a percentage above 0.'
            : first < hwCost ? 'First payment ' + currency + ' ' + money.fmt(first) + ' does not cover hardware cost ' + currency + ' ' + money.fmt(hwCost) + '.'
              : editable && missingTerms ? 'Every milestone needs terms.' : '';
  return (
    <section className="ca-card" aria-labelledby="ca-ms-h">
      <div className="ca-card-head">
        <h2 id="ca-ms-h">Payment Terms</h2>
        {warn && <span className="ca-warn" role="alert"><Icon name="alert" size={12} />{warn}</span>}
        {!editable && ms && ms.locked && <span className="ca-muted">Approved version · read-only</span>}
        {editable && ms.changed && ms.pending > 0 && (
          <button type="button" className="ca-btn primary sm push" onClick={ms.onSave} disabled={!!ms.saving}>{ms.saving ? <><span className="spinner" aria-hidden="true" />Saving…</> : 'Update Changes'}</button>
        )}
      </div>
      {!m.rows.length && !editable ? (
        <p className="ca-note">No payment milestones on this quote yet. New quotes get the default milestones from Creator when they are created.</p>
      ) : (
        <div className="ca-scroll">
          <table className="ca-table ca-ms">
            <thead>
              <tr>
                <th scope="col" className="w34"><span className="ca-th-add">MILESTONE {editable && <button type="button" className="ca-mini" onClick={add}>+ Add</button>}</span></th>
                <th scope="col" className="n w90">%</th>
                <th scope="col" className="n w170">AMOUNT ({currency}, INCL. TAX)</th>
                <th scope="col">TERMS</th>
                {editable && <th scope="col" className="w32"><span className="sr-only">Remove</span></th>}
              </tr>
            </thead>
            <tbody>
              {m.rows.map((r, i) => (
                <tr key={r.id}>
                  <td><span className="ca-cat"><span className="ca-sq" style={{ background: MILESTONE_ACCENTS[i % MILESTONE_ACCENTS.length] }} />
                    {editable ? <input className="ca-in grow" value={r.name} maxLength={100} aria-label="Milestone name" onChange={(ev) => set(i, 'name', ev.target.value)} /> : r.name || 'Milestone ' + r.milestone}
                  </span></td>
                  <td className="n">
                    {editable
                      ? <input className={'ca-in n w48' + (Number(r.percentage) > 0 ? '' : ' bad')} inputMode="decimal" value={r.percentage} aria-label="Percentage"
                        onChange={(ev) => { const v = ev.target.value.replace(/[^0-9.]/g, ''); set(i, 'percentage', v === '' ? '' : Math.max(0, Number(v))); }} />
                      : r.percentage + '%'}
                  </td>
                  <td className="n b">{money.fmt(r.amount)}</td>
                  <td>{editable ? <input className="ca-in full" value={r.terms} maxLength={255} placeholder="e.g. On signing" aria-label="Terms" onChange={(ev) => set(i, 'terms', ev.target.value)} /> : r.terms}</td>
                  {editable && (
                    <td className="c"><button type="button" className="ca-x" onClick={() => remove(i)} disabled={m.rows.length < 2} aria-label="Remove milestone" title="Remove this milestone"><Icon name="x" size={10} /></button></td>
                  )}
                </tr>
              ))}
              {editable && m.pct < 100 && (
                <tr className="ca-ms-add"><td colSpan={5}>
                  <button type="button" className="ca-mini" onClick={add}>+ Add milestone</button>
                  <span className="ca-muted">{Math.round((100 - m.pct) * 100) / 100}% is not covered yet; the new milestone starts with it.</span>
                </td></tr>
              )}
              <tr className="ca-total last">
                <td>Total</td>
                <td className="n"><span className={'ca-pill ' + (m.pct === 100 ? 'ok' : 'bad')}>{m.pct === 100 ? '100% ✓' : m.pct + '%'}</span></td>
                <td className="n">{money.fmt(m.amount)}</td><td />{editable && <td />}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
export default memo(MilestonesPanel);
