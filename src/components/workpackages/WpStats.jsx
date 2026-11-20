import { memo } from 'react';
import { pct } from '../../lib/format.js';
import { useMoney } from '../../lib/money.js';
import { marginBand } from '../../lib/calc.js';
import Icon from '../common/Icon.jsx';

// KPI strip (ops-app-ux Work Packages): six tiles; Margin takes its band colour.
function Tile({ label, value, icon, tone }) {
  return (
    <div className={'ca-kpi' + (tone ? ' tone-' + tone : '')} title={label + ': ' + value}>
      <span className="ca-kpi-ico" aria-hidden="true"><Icon name={icon} size={11} /></span>
      <span className="ca-kpi-label">{label}</span><b>{value}</b>
    </div>
  );
}

function WpStats({ summary, wpCount }) {
  const t = summary.total;
  const money = useMoney();
  const c = money.code;
  const band = marginBand(t.margin);
  const services = summary.rows.filter((r) => /service/i.test(r.category) && /2\s*point\s*0/i.test(r.category)).reduce((s, r) => s + r.price, 0);
  return (
    <div className="ca-kpis">
      <Tile label="Total cost" icon="wallet" value={c + ' ' + money.fmt(t.cost)} />
      <Tile label="Total price" icon="tag" value={c + ' ' + money.fmt(t.price)} />
      <Tile label="Total Services" icon="layers" value={c + ' ' + money.fmt(services)} />
      <Tile label="Profit" icon="trend" value={c + ' ' + money.fmt(t.profit)} />
      <Tile label={'Margin' + (band ? ' · ' + band.name : '')} icon="percent" value={pct(t.margin)} tone={band ? band.key : 'none'} />
      <Tile label="# of Work Packages" icon="grid" value={String(wpCount)} />
    </div>
  );
}
export default memo(WpStats);
