import { memo } from 'react';
import Icon from '../common/Icon.jsx';
import BoqPanel from './BoqPanel.jsx';
import MilestonesPanel from './MilestonesPanel.jsx';
import ScopeEditor from './ScopeEditor.jsx';

const TITLES = {
  boq: ['Bill of quantities', 'Every line needs type, vendor, brand, model, description, unit, quantity and price.'],
  milestones: ['Payment milestones', 'Milestones must total 100% and each needs a percentage and terms.'],
  scope: ['Scope of work', 'Customer-facing scope and terms printed on the quotation. Pick a field, edit it, then Update Changes.']
};

function SectionPanel({ panel, costing, context, summary, wps, wpsError, onClose, scope, milestones }) {
  if (!panel || !TITLES[panel]) return null;
  const [title, hint] = TITLES[panel];
  return (
    <section className="panel section-panel">
      <div className="panel-head light">
        <div><h2>{title}</h2><p className="muted small">{hint}</p></div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close panel"><Icon name="close" /></button>
      </div>
      <div className="panel-body">
        {panel === 'boq' && <BoqPanel costing={costing} wps={wps} error={wpsError} />}
        {panel === 'milestones' && <MilestonesPanel costing={costing} summary={summary} ms={milestones} />}
        {panel === 'scope' && <ScopeEditor key={scope.resetKey} {...scope} />}
      </div>
    </section>
  );
}
export default memo(SectionPanel);
