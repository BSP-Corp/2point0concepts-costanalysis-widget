/* Shared pieces for the UI prototypes. They only call the widget's existing state and actions (passed in as `m`). */
import { memo, useMemo, useState } from 'react';
import Icon from '../../components/common/Icon.jsx';
import { CURRENCIES } from '../../lib/money.js';
import { CRM_STAGES, STAGE_ALIASES } from '../../config/constants.js';
import { marginBand, workPackageTotals } from '../../lib/calc.js';
import { pct } from '../../lib/format.js';
import WpCard from '../../components/workpackages/WpCard.jsx';

export const stageIndex = (stage) => {
  const s = String(stage || '').trim().toLowerCase();
  if (!s) return -1;
  const key = STAGE_ALIASES[s] || s;
  return CRM_STAGES.findIndex((x) => x.key.toLowerCase() === key.toLowerCase());
};

export function CurrencySwitch({ m, className = '' }) {
  return (
    <div className={'px-ccy ' + className} role="radiogroup" aria-label="Display currency">
      {CURRENCIES.map((c) => (
        <button key={c.code} type="button" role="radio" aria-checked={m.money.code === c.code}
          className={m.money.code === c.code ? 'on' : ''} onClick={() => m.setDisplayCode(c.code)}>{c.label}</button>
      ))}
    </div>
  );
}

// Totals from the same summary the widget uses.
export function useTotals(m) {
  const t = m.summary.total;
  const band = marginBand(t.margin);
  return [
    { key: 'cost', label: 'Total cost', value: m.money.code + ' ' + m.money.fmt(t.cost) },
    { key: 'price', label: 'Total price', value: m.money.code + ' ' + m.money.fmt(t.price) },
    { key: 'profit', label: 'Profit', value: m.money.code + ' ' + m.money.fmt(t.profit) },
    { key: 'margin', label: 'Margin' + (band ? ' · ' + band.name : ''), value: pct(t.margin), tone: band ? band.key : 'none' }
  ];
}

// Vertical pipeline: each stage opens the existing stage popup.
export function StageList({ m }) {
  const active = stageIndex(m.deal.stage);
  return (
    <ol className="px-stages">
      {CRM_STAGES.map((s, i) => (
        <li key={s.key} className={(i < active ? 'done' : '') + (i === active ? ' current' : '')} style={{ '--sc': s.bar }}>
          <button type="button" onClick={() => m.openStage(s.key)}><i />{s.key}</button>
        </li>
      ))}
    </ol>
  );
}

// Save actions (same handlers as the version bar).
export function SaveActions({ m, vertical }) {
  const n = m.changes ? m.changes.count : 0;
  const busy = m.saving;
  return (
    <div className={'px-actions' + (vertical ? ' vertical' : '')}>
      <div className="px-actions-state"><span className={'px-dot' + (n ? ' dirty' : '')} />{n ? n + ' unsaved change' + (n === 1 ? '' : 's') : 'All changes saved'}</div>
      {m.saveError && <div className="px-actions-err">{m.saveError}</div>}
      {n > 0 && <button type="button" className="px-btn primary" disabled={!!busy} onClick={m.saveChanges}>{busy === 'create' || busy === 'update' ? 'Saving…' : 'Update Changes'}</button>}
      {n > 0 && <button type="button" className="px-btn ghost" disabled={!!busy} onClick={m.discardChanges}>Discard</button>}
      <button type="button" className="px-btn" disabled={!!busy || !m.wps} onClick={m.openDuplicate}>{busy === 'duplicate' ? 'Duplicating…' : 'Duplicate'}</button>
    </div>
  );
}

// Inline "new AV package" (same addPackage action).
export function NewPackageInline({ m, label = 'New AV package' }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  if (!open) return <button type="button" className="px-btn" onClick={() => setOpen(true)}><Icon name="plus" size={13} />{label}</button>;
  const submit = (e) => { e.preventDefault(); const err = m.addPackage(name); if (err) { setMsg(err); return; } setName(''); setMsg(''); setOpen(false); };
  return (
    <form className="px-newpkg" onSubmit={submit}>
      <input className="cell-input" autoFocus value={name} placeholder="AV package name" onChange={(e) => { setName(e.target.value); setMsg(''); }} />
      <button type="submit" className="px-btn primary">Create</button>
      <button type="button" className="px-btn ghost" onClick={() => { setOpen(false); setMsg(''); }}>Cancel</button>
      {msg && <span className="px-err">{msg}</span>}
    </form>
  );
}

// One AV package card (the real WpCard with its editing, lookups, SKU, warranty, rename, delete).
export const PackageCard = memo(function PackageCard({ m, wp, index }) {
  const lines = useMemo(() => (m.wps ? m.wps.lines.filter((l) => l.workPackageId === wp.id) : []), [m.wps, wp.id]);
  return (
    <WpCard wp={wp} lines={lines} index={index} onAddLine={m.addLine} onEditLine={m.editLine} onPatchLine={m.patchLine} onRemoveLine={m.removeLine}
      onStartEdit={m.startEdit} onCancelEdit={m.cancelEdit} onRemovePackage={m.removePackage} onRenamePackage={m.renamePackage} />
  );
});

export const packageTotals = (m, wp) => {
  const lines = m.wps ? m.wps.lines.filter((l) => l.workPackageId === wp.id) : [];
  return { count: lines.length, ...workPackageTotals(lines) };   // same calculation as the package cards
};
