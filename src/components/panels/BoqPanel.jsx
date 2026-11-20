import { memo, useMemo } from 'react';
import { useMoney } from '../../lib/money.js';
import { categoryColor } from '../../lib/categories.js';
import { chipVars } from '../../lib/colors.js';
import { consolidateBoq } from '../../lib/boq.js';
import { yearsText, avCode } from '../../lib/format.js';

// Consolidated BOQ: the same item in several AV packages is one line with the summed quantity (see lib/boq.js).
function BoqPanel({ costing, wps, error }) {
  const money = useMoney();
  const currency = money.code;
  const issues = new Map((costing.boqIssues || []).map((i) => [i.lineId, i.missing]));
  const rows = useMemo(() => (wps ? consolidateBoq(wps) : []), [wps]);
  if (error) return <p className="note info">{error}</p>;
  if (!wps) return <p className="muted">Loading lines…</p>;
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const merged = (wps.lines || []).length - rows.length;
  const missingOf = (r) => [...new Set(r.lineIds.flatMap((id) => issues.get(id) || []))];
  let lastCat = null;
  return (
    <>
      <p className="boq-note">
        Consolidated across all AV packages: <b>{rows.length}</b> item{rows.length === 1 ? '' : 's'} from {(wps.lines || []).length} line{(wps.lines || []).length === 1 ? '' : 's'}
        {merged > 0 && <> · {merged} duplicate line{merged === 1 ? '' : 's'} merged</>}
      </p>
      {issues.size > 0 && (
        <p className="note warn">{issues.size} line{issues.size > 1 ? 's are' : ' is'} incomplete. Complete the highlighted fields in Creator.</p>
      )}
      <div className="scroll">
        <table className="boq-table">
          <thead>
            <tr>
              <th scope="col">Category</th><th scope="col">Vendor</th><th scope="col">Brand</th><th scope="col">SKU</th><th scope="col">Model</th>
              <th scope="col">Description</th><th scope="col">UoM</th><th scope="col">Warranty</th><th scope="col" className="n">Qty</th>
              <th scope="col" className="n">Unit price ({currency})</th><th scope="col" className="n">Amount ({currency})</th>
              <th scope="col">AV packages</th><th scope="col">Missing</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const miss = missingOf(r);
              const m = (f) => (miss.includes(f) ? 'missing' : '');
              const newCat = r.category !== lastCat;
              lastCat = r.category;
              const cover = (Number(r.warranty) || 0) + (Number(r.extendedWarranty) || 0);
              return (
                <tr key={r.key} className={(miss.length ? 'is-issue' : '') + (newCat ? ' boq-cat-start' : '')}>
                  <td>{newCat ? <span className="cat-chip" style={chipVars(categoryColor(r.category))}>{r.category || '—'}</span> : null}</td>
                  <td className={m('Vendor')}>{r.vendor || '—'}</td>
                  <td className={m('Brand')}>{r.brand || '—'}</td>
                  <td className={'mono small ' + m('SKU')}>{r.sku || '—'}</td>
                  <td className={m('Model')}>{r.model || '—'}</td>
                  <td>{r.description}</td>
                  <td className={m('Unit of Measurement')}>{r.uom}</td>
                  <td className="small nowrap" title={r.extendedText ? 'Extended warranty: ' + r.extendedText : undefined}>{r.extendedText ? yearsText(r.warranty, '0 Years') + ' + ' + r.extendedText : yearsText(cover)}</td>
                  <td className="n mono strong">{r.quantity}</td>
                  <td className="n mono">{money.fmt(r.unitPrice)}</td>
                  <td className="n mono">{money.fmt(r.amount)}</td>
                  <td className="small">{r.packages.map((p) => <span key={p.id} className="boq-pkg" title={p.name}>{avCode(p.code)} × {p.qty}</span>)}</td>
                  <td className="req small">{miss.join(', ')}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="boq-total">
              <th scope="row" colSpan={8}>Total</th>
              <td className="n mono">{rows.reduce((s, r) => s + r.quantity, 0)}</td>
              <td />
              <td className="n mono">{money.fmt(total)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
export default memo(BoqPanel);
