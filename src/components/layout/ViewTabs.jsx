import { memo } from 'react';

const TABS = [
  { key: 'summary', label: 'Summary & Payment Terms', cls: 'tab-summary' },
  { key: 'wps', label: 'Work Packages', cls: 'tab-wps' }
];

// Each tab keeps its place; the active gradient fades in on the selected tab and out on the other (no sliding).
function ViewTabs({ active, onChange }) {
  return (
    <div className="view-tabs" role="tablist">
      {TABS.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={active === t.key}
          className={'view-tab ' + t.cls + (active === t.key ? ' on is-selected' : '')} onClick={() => onChange(t.key)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
export default memo(ViewTabs);
