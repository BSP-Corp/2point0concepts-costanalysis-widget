import { memo, useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { getDealStages, updateDealStage } from '../../api/source.js';
import { STAGE_ALIASES } from '../../config/constants.js';

// CRM value for a clicked pipeline step: same name first, else a CRM value whose alias is that step.
function crmStageFor(step, stages) {
  if (!step || !stages) return '';
  const low = step.toLowerCase();
  return stages.find((s) => s.toLowerCase() === low)
    || stages.find((s) => String(STAGE_ALIASES[s.toLowerCase()] || '').toLowerCase() === low) || '';
}

// Pipeline stage update. Options = the CRM Deals "Stage" values already sent with the deal (deal.stageOptions from
// Widget.get_cost_analysis); if absent, the stage API's "list" action. Save = the existing update function (action update).
// No stage list lives in the widget.
function StageModal({ estimateId, current, target, dealTitle, options, onClose, onSaved, leaving }) {
  const preset = Array.isArray(options) && options.length ? options.map(String) : null;
  const [stages, setStages] = useState(preset);
  const [loadError, setLoadError] = useState('');
  const [choice, setChoice] = useState(crmStageFor(target, preset) || current || '');
  const [noMatch, setNoMatch] = useState(false);
  // The clicked pipeline step is selected as soon as the CRM stage values are known.
  useEffect(() => {
    if (!target || !stages) return;
    const hit = crmStageFor(target, stages);
    if (hit) setChoice(hit);
    setNoMatch(!hit);
  }, [target, stages]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const dialog = useRef(null);

  useEffect(() => {
    if (preset) return undefined;
    let alive = true;
    getDealStages(estimateId)
      .then((r) => alive && setStages(r.stages || []))
      .catch((err) => { console.error('[cost-analysis] CRM stages unavailable', err); if (alive) setLoadError('failed'); });
    return () => { alive = false; };
  }, [estimateId]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', onKey);
    if (dialog.current) dialog.current.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  const save = () => {
    if (!choice || choice === current || saving) return;
    setSaving(true); setSaveError('');
    updateDealStage(estimateId, choice)
      .then((r) => onSaved(r.stage || choice))
      .catch((err) => { console.error('[cost-analysis] stage update failed', { stage: choice, error: err, response: err && err.response }); setSaving(false); setSaveError('failed'); });
  };

  return (
    <div className={'modal-backdrop' + (leaving ? ' is-leaving' : '')} onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="stage-modal-title" tabIndex={-1} ref={dialog}>
        <div className="modal-head">
          <div>
            <div className="label">CRM deal pipeline</div>
            <h2 id="stage-modal-title">Update stage</h2>
            {dealTitle && <p className="muted small">{dealTitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={saving} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="modal-body">
          {loadError && <p className="note err">Something went wrong. Please contact the administrator.</p>}
          {!stages && !loadError && <div className="skeleton small-skel" aria-busy="true" />}
          {stages && (
            <div className="stage-options" role="radiogroup" aria-label="Pipeline stage">
              {stages.map((s) => (
                <button key={s} type="button" role="radio" aria-checked={choice === s}
                  className={'stage-option' + (choice === s ? ' is-selected' : '') + (current === s ? ' is-current' : '')}
                  onClick={() => setChoice(s)} disabled={saving}>
                  <span className="stage-option-name">{s}</span>
                  {current === s && <span className="stage-option-tag">Current</span>}
                </button>
              ))}
            </div>
          )}
          {noMatch && <p className="note warn">“{target}” has no matching CRM stage. Choose the CRM stage below.</p>}
          {saveError && <p className="note err">Something went wrong. Please contact the administrator.</p>}
          {saving && (
            <div className="modal-busy" role="status" aria-live="polite">
              <span className="spinner" aria-hidden="true" /><span>Updating the deal stage…</span>
            </div>
          )}
        </div>
        <div className="modal-foot">
          <div className="stage-change" aria-live="polite">
            {choice && choice !== current
              ? <><span className="muted">{current || 'No stage'}</span><span className="arrow">→</span><b>{choice}</b></>
              : null}
          </div>
          <button type="button" className="btn outline sm" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="btn primary sm" onClick={save} disabled={!stages || !choice || choice === current || saving} aria-busy={saving}>
            {saving ? <><span className="spinner" aria-hidden="true" />Updating…</> : 'Update stage'}
          </button>
        </div>
      </div>
    </div>
  );
}
export default memo(StageModal);
