import { memo, useEffect, useMemo, useState } from 'react';
import DevNotice from '../common/DevNotice.jsx';
import { list, add, update, remove, currentEstimate } from '../../api/records.js';
import { avCode } from '../../lib/format.js';

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round(v * 100) / 100;
const SHIP = [
  ['Shipment_Ref', 'Ref', 'text'], ['Mode', 'Mode', ['Air', 'Sea', 'Courier', 'Road (GCC)']], ['Origin', 'Origin', 'text'],
  ['Incoterm', 'Incoterm', ['EXW', 'FOB', 'CIF', 'DAP', 'DDP']], ['Weight_kg', 'Weight kg', 'n'], ['CBM', 'CBM', 'n'],
  ['Goods_Value', 'Goods value', 'n'], ['Freight', 'Freight', 'n'], ['Duty_Percent', 'Duty %', 'n'], ['Duty_Amount', 'Duty', 'ro'],
  ['Clearance', 'Clearance', 'n'], ['Insurance_Amount', 'Insurance', 'n'], ['Total', 'Total', 'ro'], ['ETA', 'ETA', 'text'],
  ['Status', 'Status', ['Draft', 'Quoted', 'Booked', 'Delivered']]
];
const TRIP = [
  ['Movement', 'Movement', ['Site delivery', 'Port / airport collection', 'Crew transport', 'Waste & packaging return']],
  ['From_field', 'From', 'text'], ['To_field', 'To', 'text'], ['Vehicle', 'Vehicle', 'veh'], ['Load_CBM', 'Load CBM', 'n'],
  ['Days', 'Days', 'n'], ['Trips_Per_Day', 'Trips / day', 'n'], ['Trips', 'Trips', 'ro'], ['Rate_Per_Trip', 'Rate / trip', 'n'], ['Total', 'Total', 'ro']
];
const calcShip = (s) => { const duty = r2(num(s.Goods_Value) * num(s.Duty_Percent) / 100); return { ...s, Duty_Amount: duty, Total: r2(num(s.Freight) + duty + num(s.Clearance) + num(s.Insurance_Amount)) }; };
const calcTrip = (t) => { const trips = num(t.Days) * num(t.Trips_Per_Day); return { ...t, Trips: trips, Total: r2(trips * num(t.Rate_Per_Trip)) }; };

function Sheet({ title, form, cols, rows, setRows, calc, blank, vehicles, readOnly, onError }) {
  const est = currentEstimate();
  const patch = (row, k, v) => {
    let next = calc({ ...row, [k]: v });
    if (k === 'Vehicle') { const veh = vehicles.find((x) => x.ID === v); if (veh) next = calc({ ...next, Rate_Per_Trip: veh.Rate_Per_Trip }); }
    setRows((rs) => rs.map((x) => (x.ID === row.ID ? next : x)));
    return next;
  };
  const save = (row) => { const { ID, ...data } = row; delete data.Cost_Analysis; update(form, ID, data).catch(onError); };
  const create = () => add(form, calc({ Cost_Analysis: est, ...blank })).then((r) => setRows((rs) => [...rs, r]), onError);
  const del = (row) => remove(form, row.ID).then(() => setRows((rs) => rs.filter((x) => x.ID !== row.ID)), onError);
  const total = rows.reduce((s, x) => s + num(x.Total), 0);
  return (
    <section className="ca-card">
      <div className="ca-card-head"><h2>{title}</h2><span className="ca-muted">{rows.length} · total AED {total.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
        {!readOnly && <button type="button" className="ca-btn primary sm push" onClick={create}>+ Add</button>}</div>
      <div className="ca-scroll"><table className="ca-table lo-table">
        <thead><tr>{cols.map(([k, l, t]) => <th key={k} className={t === 'n' || t === 'ro' ? 'n' : ''}>{l.toUpperCase()}</th>)}<th /></tr></thead>
        <tbody>
          {!rows.length && <tr><td colSpan={cols.length + 1} className="ca-empty">Nothing added yet.</td></tr>}
          {rows.map((row) => (
            <tr key={row.ID}>{cols.map(([k, , t]) => (
              <td key={k} className={t === 'n' || t === 'ro' ? 'n' : ''}>
                {t === 'ro' || readOnly ? (t === 'veh' ? (vehicles.find((v) => v.ID === row[k]) || {}).Vehicle || '' : row[k] ?? '')
                  : Array.isArray(t) || t === 'veh'
                    ? <select value={row[k] || ''} onChange={(e) => save(patch(row, k, e.target.value))}><option value="" />
                      {(t === 'veh' ? vehicles.map((v) => [v.ID, v.Vehicle]) : t.map((o) => [o, o])).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                    : <input type={t === 'n' ? 'number' : 'text'} value={row[k] ?? ''} onChange={(e) => patch(row, k, e.target.value)} onBlur={() => save(rows.find((x) => x.ID === row.ID))} />}
              </td>
            ))}<td>{!readOnly && <button type="button" className="row-tool" aria-label="Remove" onClick={() => del(row)}>×</button>}</td></tr>
          ))}
        </tbody>
      </table></div>
    </section>
  );
}

/* Logistics: shipments (freight, duty, clearance, insurance), local transport trips and the split of their cost per work package. */
function LogisticsView({ wps, readOnly }) {
  const est = currentEstimate();
  const [ships, setShips] = useState([]);
  const [trips, setTrips] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [allocs, setAllocs] = useState([]);
  const [st, setSt] = useState({ busy: true, error: '' });
  const onError = (e) => setSt({ busy: false, error: String((e && e.message) || 'Could not reach Zoho Creator') });
  useEffect(() => {
    const c = '(Cost_Analysis == ' + est + ')';
    Promise.all([list('Shipment', c), list('Local_Transport_Trip', c), list('Vehicle_Rate'), list('Logistics_Allocation', c)])
      .then(([a, b, v, l]) => { setShips(a); setTrips(b); setVehicles(v); setAllocs(l); setSt({ busy: false, error: '' }); }, onError);
  }, [est]);
  // Split by each package's share of total cost.
  const shares = useMemo(() => {
    if (!wps) return [];
    const cost = (id) => wps.lines.filter((l) => l.workPackageId === id).reduce((s, l) => s + num(l.unitCost) * num(l.quantity), 0);
    const all = wps.workPackages.reduce((s, w) => s + cost(w.id), 0) || 1;
    return wps.workPackages.map((w) => ({ code: avCode(w.code), name: w.name, pct: r2(cost(w.id) / all * 100) }));
  }, [wps]);
  const pool = ships.reduce((s, x) => s + num(x.Total), 0) + trips.reduce((s, x) => s + num(x.Total), 0);
  const allocate = () => {
    setSt({ busy: true, error: '' });
    Promise.all(allocs.map((a) => remove('Logistics_Allocation', a.ID)))
      .then(() => Promise.all(shares.map((s) => add('Logistics_Allocation', { Cost_Analysis: est, Work_Package: s.code + ' · ' + s.name, Percent: s.pct, Amount: r2(pool * s.pct / 100) }))))
      .then((l) => { setAllocs(l); setSt({ busy: false, error: '' }); }, onError);
  };
  if (st.busy && !ships.length && !trips.length) return <section className="ca-card ca-pad ca-muted">Loading logistics…</section>;
  return (
    <div className="lo-wrap">
      {st.error && <div className="ca-warn">{st.error}</div>}
      <Sheet title="Shipments" form="Shipment" cols={SHIP} rows={ships} setRows={setShips} calc={calcShip} blank={{ Mode: 'Air', Incoterm: 'EXW', Status: 'Draft' }} vehicles={vehicles} readOnly={readOnly} onError={onError} />
      <Sheet title="Local transport" form="Local_Transport_Trip" cols={TRIP} rows={trips} setRows={setTrips} calc={calcTrip} blank={{ Movement: 'Site delivery', Days: 1, Trips_Per_Day: 1 }} vehicles={vehicles} readOnly={readOnly} onError={onError} />
      <section className="ca-card">
        <div className="ca-card-head"><h2>Cost allocation per work package</h2><span className="ca-muted">Logistics total AED {pool.toLocaleString('en-US', { maximumFractionDigits: 2 })} · split by share of cost</span>
          {!readOnly && <button type="button" className="ca-btn primary sm push" disabled={st.busy || !shares.length} onClick={allocate}>Allocate</button>}</div>
        <table className="ca-table"><thead><tr><th>WORK PACKAGE</th><th className="n">%</th><th className="n">AMOUNT (AED)</th></tr></thead>
          <tbody>{!allocs.length && <tr><td colSpan={3} className="ca-empty">Not allocated yet. Allocate splits the logistics total across the work packages.</td></tr>}
            {allocs.map((a) => <tr key={a.ID}><td>{a.Work_Package}</td><td className="n">{a.Percent}%</td><td className="n">{num(a.Amount).toLocaleString('en-US', { maximumFractionDigits: 2 })}</td></tr>)}</tbody></table>
      </section>
      <DevNotice compact title="Forwarder RFQs" text="Sending RFQs to forwarders and comparing their quotes will be added next; the forms are ready in Zoho Creator." />
    </div>
  );
}
export default memo(LogisticsView);
