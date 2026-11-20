import { memo } from 'react';
import { pct } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import MarginGuidance from './MarginGuidance.jsx';

function CostSummary({ summary, versionLabel }) {
  const { rows, total } = summary;
  const money = useMoney();
  return (
    <section className="ca-card" aria-labelledby="ca-sum-h">
      <div className="ca-card-head"><h2 id="ca-sum-h">Cost and selling price summary</h2>{versionLabel && <span className="ca-muted">{versionLabel}</span>}</div>
      <div className="ca-scroll">
        <table className="ca-table ca-sum">
          <thead>
            <tr>
              <th scope="col">DESCRIPTION</th>
              <th scope="col" className="n w90">% COST</th>
              <th scope="col" className="n">TOTAL COST ({money.code})</th>
              <th scope="col" className="n">TOTAL PRICE ({money.code})</th>
              <th scope="col" className="n">PROFIT ({money.code})</th>
              <th scope="col" className="n">MARGIN</th>
            </tr>
          </thead>
          <tbody>
            {!rows.length && <tr><td colSpan={6} className="ca-empty">No cost line items in this version yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.category} className={r.cost || r.price ? '' : 'is-zero'}>
                <td><span className="ca-cat"><span className="ca-dot" style={{ background: r.color }} />{r.category}</span></td>
                <td className="n">{pct(r.costShare)}</td>
                <td className="n">{money.fmt(r.cost)}</td>
                <td className="n">{money.fmt(r.price)}</td>
                <td className="n">{money.fmt(r.profit)}</td>
                <td className="n">{r.price ? pct(r.margin) : '—'}</td>
              </tr>
            ))}
            <tr className="ca-total">
              <td>Grand total</td><td className="n">100%</td><td className="n">{money.fmt(total.cost)}</td><td className="n">{money.fmt(total.price)}</td>
              <td className="n">{money.fmt(total.profit)}</td><td className="n">{pct(total.margin)}</td>
            </tr>
            {total.tax != null && <>
              <tr className="ca-sub"><td>Tax ({total.taxRate}%)</td><td /><td /><td className="n">{money.fmt(total.tax)}</td><td /><td /></tr>
              <tr className="ca-total last"><td>Total incl. tax</td><td /><td /><td className="n">{money.fmt(total.grand)}</td><td /><td /></tr>
            </>}
          </tbody>
        </table>
      </div>
      <MarginGuidance margin={total.margin} />
    </section>
  );
}
export default memo(CostSummary);
