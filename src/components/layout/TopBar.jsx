import { memo } from 'react';
import { useThumb } from '../../lib/useThumb.js';
import Icon from '../common/Icon.jsx';
import { date } from '../../lib/format.js';
import { CURRENCIES, currenciesFor, useMoney } from '../../lib/money.js';

// The sample's "Sign out" is replaced by the Creator user: inside Creator the session belongs to Creator.
// Display currency: Creator amounts are in the estimate's base currency; every amount on screen is converted with one rate.
// fx = rates the server converted line currencies with. Amber when stale or a line currency had no rate.
// onBack: only when the page was opened from the Project Widget (returns to that project). onHome: Project Search Dashboard.
// onProject: the Project of the deal's approved version (Home → Project → Cost Analysis).
function TopBar({ context, currency, onCurrency, onHistory, hasHistory, onBack, onHome, onProject }) {
  const money = useMoney();
  const [switchRef, thumb, thumbStyle] = useThumb('.ccy-opt.is-selected', currency);   // sliding selection pill
  const fx = context.fx;
  const fxWarn = fx && (fx.stale || (fx.missing && fx.missing.length > 0));
  const fxTitle = 'Base currency ' + money.base + (money.rateText ? ' · ' + money.rateText : '') + ' · Official USD pegs (AED 3.6725, SAR 3.75).'
    + (fx && fx.stale ? ' Rates are older than 3 days.' : '')
    + (fx && fx.missing && fx.missing.length ? ' No rate for: ' + fx.missing.join(', ') + ' (shown unconverted).' : '');
  return (
    <header className="topbar">
      <div className="topbar-title">
        {onHome && (
          <button type="button" className="back-btn" onClick={onHome} title="Back to the Project Search Dashboard" aria-label="Home: Project Search">
            <Icon name="home" size={15} />Home
          </button>
        )}
        {onBack && (
          <button type="button" className="back-btn" onClick={onBack} title="Back to the project" aria-label="Back to the project">
            <Icon name="back" size={15} />Back
          </button>
        )}
        {onProject && (
          <button type="button" className="back-btn" onClick={onProject} title="Open the project of the approved version" aria-label="Open the project">
            <Icon name="layers" size={15} />Project
          </button>
        )}
        <h1>Cost Analysis</h1>
      </div>
      <div className="topbar-meta">
        <span title={context.entityName || ''}>Entity: <b>{context.entity}</b></span>
        {/* Rate change — same design as the prototype's "Display currency" toggle (CostAnalysis.tsx) */}
        <div className="ccy-toggle" title={fxTitle}>
          <div className="ccy-caption"><div className="ccy-title">Display currency</div><div className="ccy-base">Base: {money.base}</div></div>
          <div className="ccy-switch" role="radiogroup" aria-label="Display currency" ref={switchRef}>
            {thumb && <span className={'ccy-thumb' + (thumb.ready ? ' is-ready' : '')} aria-hidden="true" style={thumbStyle} />}
            {currenciesFor(money.base).map((c) => (
              <button key={c.code} type="button" role="radio" aria-checked={currency === c.code} aria-pressed={currency === c.code} title={c.name}
                className={'ccy-opt' + (currency === c.code ? ' is-selected' : '')} onClick={() => onCurrency(c.code)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
        {fx && <span className={'fx' + (fxWarn ? ' warn' : '')} title={fxTitle}>Rates: <b>{date(fx.asOf) || 'Fixed'}</b></span>}
        <button type="button" className="history-btn" onClick={onHistory} title="Quote History" aria-label="Open Quote History">
          <Icon name="history" size={15} />History{hasHistory && <span className="history-dot" aria-hidden="true" />}
        </button>
        <span className="user-chip" title={context.user.email}><Icon name="user" size={15} />{context.user.name}</span>
      </div>
    </header>
  );
}
export default memo(TopBar);
