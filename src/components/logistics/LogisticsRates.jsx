import { memo, useEffect, useState } from 'react';
import { saveLogistics } from '../../api/source.js';
import { ZONES, SETTING_UNITS, SETTING_LABELS, SETTING_DEFAULTS } from '../../lib/logistics.js';

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const FREIGHT = ['Air', 'Sea', 'Courier'];
const OTHER = ['LED weight', 'Air volumetric', 'Courier volumetric', 'Sea kg per CBM', 'Default margin'];

// Same rows as the Creator grids, in a fixed order, with defaults for rows that are missing.
function normalise(r) {
  const s = r || {};
  return {
    freight: FREIGHT.map((m) => ({ mode: m, rate: num(((s.freight || []).find((f) => f.mode === m) || {}).rate) })),
    fees: (s.fees || []).map((f, i) => ({ fee: f.fee || '', air: num(f.air), sea: num(f.sea), fz: num(f.fz), sort: num(f.sort) || i + 1 })),
    zones: (s.zones || []).map((z) => ({ zone: z.zone, cities: z.cities || '', rate: num(z.rate) })).filter((z) => z.zone),
    other: OTHER.map((k) => { const o = (s.other || []).find((x) => x.setting === k); return { setting: k, value: o ? num(o.value) : SETTING_DEFAULTS[k] }; })
  };
}

// Number input that shows "–" for 0 and saves on blur; read-only: plain dark text, no input box.
function N({ value, onSave, disabled, wide }) {
  const [v, setV] = useState(value ? String(value) : '');
  useEffect(() => { setV(value ? String(value) : ''); }, [value]);
  if (disabled) return <span className="lg-val n">{value ? Number(value).toLocaleString('en-US') : '–'}</span>;
  return <input className={'lg-in lg-num' + (wide ? ' lg-w' : '')} inputMode="decimal" value={v} placeholder="–" disabled={disabled}
    onChange={(e) => setV(e.target.value)} onBlur={() => { if (num(v) !== num(value)) onSave(num(v)); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}
function T({ value, onSave, disabled, placeholder }) {
  const [v, setV] = useState(value || '');
  useEffect(() => { setV(value || ''); }, [value]);
  if (disabled) return <span className="lg-val">{value || '–'}</span>;
  return <input className="lg-in" value={v} placeholder={placeholder} disabled={disabled} onChange={(e) => setV(e.target.value)}
    onBlur={() => { if (v !== (value || '')) onSave(v); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}

/* Rates & fees: "This deal" edits the quote's Logistics record (changes apply to this deal only, shipments recalculate);
   "Master template" only shows Developer Parameters (the rates every new deal starts with) — read-only here. */
function LogisticsRates({ data, estimateId, readOnly, onSaved, onError, onPatch }) {
  const [scope, setScope] = useState('deal');
  const [saving, setSaving] = useState(false);
  const rates = normalise(scope === 'deal' ? data.deal : data.master);
  const ro = scope === 'master' || readOnly;   // the master template is never edited from the widget

  const commit = (next) => {
    if (scope !== 'deal') return;
    const key = scope === 'deal' ? 'deal' : 'master';
    onPatch((d) => ({ ...d, [key]: { ...d[key], ...next } }));
    setSaving(true);
    saveLogistics(estimateId, 'save_rates', { scope: 'deal', rates: next })
      .then(() => onSaved(), onError)
      .finally(() => setSaving(false));
  };
  const set = (part, i, field, value) => commit({ ...rates, [part]: rates[part].map((r, k) => (k === i ? { ...r, [field]: value } : r)) });
  const drop = (part, i) => commit({ ...rates, [part]: rates[part].filter((_, k) => k !== i) });
  const usedZones = new Set(rates.zones.map((z) => z.zone));
  const nextZone = ZONES.find((z) => z !== 'Fork lift' && !usedZones.has(z));
  const sum = (k) => rates.fees.reduce((s, f) => s + num(f[k]), 0);

  return (
    <div className="lg-rates">
      <div className="lg-edit">
        <b>{scope === 'deal' ? 'Editing' : 'Viewing'}</b>
        <span className="lg-seg is-dark">
          <button type="button" className={scope === 'deal' ? 'is-on' : ''} onClick={() => setScope('deal')}>This deal</button>
          <button type="button" className={scope === 'master' ? 'is-on' : ''} onClick={() => setScope('master')}>Master template</button>
        </span>
        <span>{scope === 'deal' ? 'Changes apply to this deal only.' : 'Read-only: the rates every new deal starts with (Developer Parameters).'}</span>
        {saving && <span className="lg-saving">Saving…</span>}
      </div>
      <div className="lg-rgrid">
        <div>
          <h4>Freight rates</h4>
          <table className="lg-table lg-mini"><thead><tr><th>Mode</th><th className="n">AED / kg</th></tr></thead>
            <tbody>{rates.freight.map((f, i) => <tr key={f.mode}><td><b>{f.mode}</b></td><td className="n"><N value={f.rate} disabled={ro} onSave={(v) => set('freight', i, 'rate', v)} /></td></tr>)}</tbody></table>
        </div>
        <div>
          <h4>Fees · UAE · AED</h4>
          <table className="lg-table lg-mini"><thead><tr><th>Fee</th><th className="n">Air</th><th className="n">Sea</th><th className="n">Free zone</th><th /></tr></thead>
            <tbody>
              {rates.fees.map((f, i) => (
                <tr key={i}><td>{!ro && (!f.fee || f.fee === 'New fee') ? <T value={f.fee === 'New fee' ? '' : f.fee} placeholder="Fee name" onSave={(v) => set('fees', i, 'fee', v)} /> : <b>{f.fee}</b>}</td>
                  <td className="n"><N value={f.air} disabled={ro} onSave={(v) => set('fees', i, 'air', v)} /></td>
                  <td className="n"><N value={f.sea} disabled={ro} onSave={(v) => set('fees', i, 'sea', v)} /></td>
                  <td className="n"><N value={f.fz} disabled={ro} onSave={(v) => set('fees', i, 'fz', v)} /></td>
                  <td className="c">{!ro && <button type="button" className="lg-x" aria-label="Remove fee" onClick={() => drop('fees', i)}>×</button>}</td></tr>
              ))}
              <tr className="lg-sum"><td>Total per shipment</td><td className="n">{sum('air').toLocaleString('en-US')}</td><td className="n">{sum('sea').toLocaleString('en-US')}</td><td className="n">{sum('fz').toLocaleString('en-US')}</td><td /></tr>
            </tbody></table>
          {!ro && <button type="button" className="lg-dash" onClick={() => commit({ ...rates, fees: [...rates.fees, { fee: 'New fee', air: 0, sea: 0, fz: 0, sort: rates.fees.length + 1 }] })}>+ Add fee</button>}
        </div>
        <div>
          <h4>Local transport · AED</h4>
          <table className="lg-table lg-mini"><thead><tr><th>Zone</th><th>Cities</th><th className="n">Rate</th><th /></tr></thead>
            <tbody>{rates.zones.map((z, i) => (
              <tr key={z.zone}><td><b className="lg-zbox">{z.zone}</b></td>
                <td>{z.zone === 'Fork lift' ? <span className="ca-muted">Per use</span> : <T value={z.cities} disabled={ro} onSave={(v) => set('zones', i, 'cities', v)} />}</td>
                <td className="n"><N value={z.rate} disabled={ro} onSave={(v) => set('zones', i, 'rate', v)} /></td>
                <td className="c">{!ro && z.zone !== 'Fork lift' && <button type="button" className="lg-x" aria-label="Remove zone" onClick={() => drop('zones', i)}>×</button>}</td></tr>
            ))}</tbody></table>
          {!ro && nextZone && <button type="button" className="lg-dash" onClick={() => commit({ ...rates, zones: [...rates.zones.filter((z) => z.zone !== 'Fork lift'), { zone: nextZone, cities: '', rate: 0 }, ...rates.zones.filter((z) => z.zone === 'Fork lift')] })}>+ Add zone</button>}
        </div>
        <div>
          <h4>Other</h4>
          <table className="lg-table lg-mini"><thead><tr><th>Setting</th><th className="n">Value</th></tr></thead>
            <tbody>{rates.other.map((o, i) => (
              <tr key={o.setting}><td><b>{SETTING_LABELS[o.setting] || o.setting}</b></td>
                <td className="n"><span className="lg-unitc"><N value={o.value} wide disabled={ro} onSave={(v) => set('other', i, 'value', v)} /><small>{SETTING_UNITS[o.setting]}</small></span></td></tr>
            ))}</tbody></table>
        </div>
      </div>
    </div>
  );
}
export default memo(LogisticsRates);
