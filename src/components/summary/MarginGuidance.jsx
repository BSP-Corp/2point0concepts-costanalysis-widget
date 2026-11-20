import { memo } from 'react';
import { MARGIN_BANDS } from '../../config/constants.js';
import { marginBand } from '../../lib/calc.js';
import { pct } from '../../lib/format.js';

function MarginGuidance({ margin }) {
  const band = marginBand(margin);
  return (
    <div className="ca-guide">
      <div className="ca-guide-text"><span className="ca-eyebrow amber">MARGIN GUIDANCE</span><span>{band ? band.text : 'No selling price yet.'}</span></div>
      <div className="ca-bands">
        {MARGIN_BANDS.map((b) => (
          <span key={b.key} className={'ca-band ' + b.key + (band && band.key === b.key ? ' on' : '')}>
            {b.label} · {b.name}{band && band.key === b.key ? ' · ' + pct(margin) : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
export default memo(MarginGuidance);
