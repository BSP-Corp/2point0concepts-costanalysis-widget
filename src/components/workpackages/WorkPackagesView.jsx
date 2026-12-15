import { memo, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../common/Icon.jsx';
import WpStats from './WpStats.jsx';
import LineGrid from './LineGrid.jsx';
import { useMoney } from '../../lib/money.js';
import { taxRateOf, taxTotal } from '../../lib/calc.js';
import { pct } from '../../lib/format.js';
import AutoText from '../common/AutoText.jsx';
import DevNotice from '../common/DevNotice.jsx';

const META = ['id', 'isNew', 'isEditing', 'workPackageId'];
const valuesOf = (l) => Object.fromEntries(Object.entries(l).filter(([k]) => !META.includes(k)));
// Values the user can change (record IDs are kept in step by the lookups and are not a change on their own).
const shownOf = (l) => { const v = valuesOf(l); delete v.ids; delete v.productFill; delete v.countryCleared; return JSON.stringify(v); };

// New AV Package: inline name field (a browser prompt is blocked inside the Creator widget frame).
function NewPackage({ onAdd }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const submit = (ev) => { ev.preventDefault(); const err = onAdd(name); if (err) { setMsg(err); return; } setName(''); setMsg(''); setOpen(false); };
  if (!open) {
    return <button type="button" className="new-package" onClick={() => setOpen(true)}><Icon name="plus" size={14} />New AV Package</button>;
  }
  return (
    <form className="new-package-form" onSubmit={submit}>
      <AutoText className="cell-input" autoFocus value={name} placeholder="AV package name, e.g. Audio System" aria-label="AV package name"
        onChange={(ev) => { setName(ev.target.value); setMsg(''); }} onKeyDown={(ev) => { if (ev.key === 'Escape') { setOpen(false); setMsg(''); } }} />
      <button type="submit" className="btn primary sm">Create</button>
      <button type="button" className="btn outline sm" onClick={() => { setOpen(false); setMsg(''); setName(''); }}>Cancel</button>
      {msg && <span className="new-package-msg">{msg}</span>}
    </form>
  );
}

// readOnly: approved version — line items open as details only; no new package, add, edit or delete.
function WorkPackagesView({ wps, summary, versionLabel, error, onAddLine, onEditLine, onPatchLine, onRemoveLine, onStartEdit, onCancelEdit, onAddPackage, onRemovePackage, onRenamePackage, onReorderPackage, readOnly }) {   // eslint-disable-line no-unused-vars
  const money = useMoney();
  const groups = useMemo(() => {
    if (!wps) return [];
    const by = new Map(wps.workPackages.map((w) => [w.id, []]));
    wps.lines.forEach((l) => { if (by.has(l.workPackageId)) by.get(l.workPackageId).push(l); });
    return wps.workPackages.map((w) => ({ wp: w, lines: by.get(w.id) }));
  }, [wps]);

  // ---- Overall tax: each line at its own rate (line → product → country), shown with the rate(s) used ----
  const countryTax = wps && wps.tax ? wps.tax : { rate: 0, name: '' };
  const tax = useMemo(() => {
    if (!wps) return null;
    return { amount: taxTotal(wps.lines, countryTax.rate), label: pct(taxRateOf(null, countryTax.rate)), title: 'VAT of the quote entity: ' + pct(countryTax.rate) };
  }, [wps, countryTax.rate, countryTax.name]);

  // ---- Line items are edited in place in the sheet (LineGrid); the line just added is highlighted ----
  const [flash, setFlash] = useState('');
  const known = useRef(null);
  useEffect(() => {
    if (!wps) return;
    const ids = new Set(wps.lines.map((x) => x.id));
    if (known.current) { const hit = wps.lines.find((x) => x.isNew && !known.current.has(x.id)); if (hit) setFlash(hit.id); }
    known.current = ids;
  }, [wps]);
  useEffect(() => { if (!flash) return undefined; const t = setTimeout(() => setFlash(''), 2200); return () => clearTimeout(t); }, [flash]);

  if (error) return <p className="note info" role="status">{error}</p>;
  if (!wps) return <div className="skeleton" aria-busy="true" />;
  return (
    <div className="wps-view">
      {wps.fxMissing && wps.fxMissing.length > 0 && <p className="ca-warn">No rate for {wps.fxMissing.join(', ')}: those lines are shown unconverted.</p>}
      <WpStats summary={summary} wpCount={wps.workPackages.length} />
      <section className="ca-card">
        <div className="ca-bar"><h2>Build work packages with Claude</h2><span className="ca-bar-sub">Drop an RFP, tender, BOQ or client brief · Claude splits it into work packages with line items and scope</span></div>
        <div className="ca-pad"><DevNotice compact title="Claude connector" text="Building work packages from an RFP, tender or BOQ with Claude is still in development. We will let you know as soon as it is ready; until then add packages and lines below." /></div>
      </section>
      {groups.length
        ? <LineGrid groups={groups} flash={flash} readOnly={readOnly} newPackage={<NewPackage onAdd={onAddPackage} />}
          onAddLine={onAddLine} onEditLine={onEditLine} onPatchLine={onPatchLine} onRemoveLine={onRemoveLine} onCancelEdit={onCancelEdit}
          onRenamePackage={onRenamePackage} onRemovePackage={onRemovePackage} onReorderPackage={onReorderPackage} />
        : <>
          <div className="wps-toolbar">
            <div className="wps-toolbar-text"><b>AV packages</b><span className="muted small">Each AV package groups its Cost Line Items (Work Package).</span></div>
            {readOnly ? <span className="ro-tag"><Icon name="lock" size={13} />Approved · read-only</span> : <NewPackage onAdd={onAddPackage} />}
          </div>
          <p className="note">This version has no work packages yet.</p>
        </>}
    </div>
  );
}
export default memo(WorkPackagesView);
