import { memo } from 'react';
import { CRM_STAGES, STAGE_ALIASES } from '../../config/constants.js';

// Exact name, then case-insensitive, then CRM alias (e.g. "Proposal/Price Quote" → Quote Submitted).
function stageIndex(stage) {
  const s = String(stage || '').trim().toLowerCase();
  if (!s) return -1;
  const key = STAGE_ALIASES[s] || s;
  return CRM_STAGES.findIndex((x) => x.key.toLowerCase() === key.toLowerCase());
}

const NEUTRAL = { soft: '#f1f5f9', text: '#475569' };

// Each pipeline step is its own button: hover lifts only that step's line; click opens the stage popup with that step chosen.
// The pill opens the popup on the current stage. Hover never opens the popup.
function StageProgress({ stage, onEdit }) {
  const active = stageIndex(stage);
  const current = CRM_STAGES[active] || NEUTRAL;
  return (
    <section className="ca-card ca-stages" aria-label="CRM deal progress">
      <div className="ca-stages-head">
        <span className="ca-eyebrow blue">CRM DEAL PROGRESS</span>
        <button type="button" className="ca-stage-chip" style={{ background: current.soft, color: current.text }} onClick={() => onEdit(null)}
          aria-label={'CRM deal stage: ' + (stage || 'No stage')} aria-haspopup="dialog">{stage || 'No stage'}</button>
      </div>
      <div className="ca-stage-grid">
        {CRM_STAGES.map((s, i) => (
          <button key={s.key} type="button" className={'ca-stage' + (i === active ? ' on' : '') + (i <= active ? ' reached' : '')} aria-pressed={i === active}
            aria-current={i === active ? 'step' : undefined} onClick={() => onEdit(s.key)} aria-haspopup="dialog" style={{ '--bar': s.bar, '--soft': s.soft, '--fg': s.text }}>
            <span className="ca-stage-bar" /><span className="ca-stage-name">{s.key}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
export default memo(StageProgress);
