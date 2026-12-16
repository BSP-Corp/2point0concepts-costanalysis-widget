import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getLogistics, saveLogistics } from '../../api/source.js';
import { useMoney } from '../../lib/money.js';
import { amount, avCode } from '../../lib/format.js';
import {
  MODES, FREIGHT_MODES, SOURCING, sourcingOf, readSettings, computeShipments, transportTotal, feesTotal, allocate, priceOf, suggestTransport
} from '../../lib/logistics.js';
import LogisticsRates from './LogisticsRates.jsx';
import LogisticsDocs, { QuoteButton } from './LogisticsDocs.jsx';

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const blank = (v) => v == null || v === '' || (typeof v === 'number' && !Number.isFinite(v));
const isSaved = (id) => !!id && !String(id).startsWith('new-');   // lines added in this session have no Creator record yet
const QUOTE_SHARE_WARN = 25;   // a line's logistics price above this % of its goods value shows in red

// Text input that saves on blur / Enter (keeps typing smooth, one save per edit).
function Cell({ value, onSave, placeholder, disabled, className, type = 'text', invalid }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => { setV(value ?? ''); }, [value]);
  const commit = () => { if (String(v) !== String(value ?? '')) onSave(v); };
  return (
    <input className={'lg-in' + (className ? ' ' + className : '') + (invalid ? ' is-req' : '')} type={type === 'number' ? 'text' : type} inputMode={type === 'number' ? 'decimal' : undefined}
      value={v} placeholder={placeholder} disabled={disabled} onChange={(e) => setV(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
  );
}

/* Logistics tab: header totals, settings (documents, rates & fees), shipments per supplier, local transport & delivery,
   fees and the cost allocation per work package. Data: Widget.logistics (forms Logistics, Shipment, Fees, Local_Transport). */
function LogisticsView({ wps, readOnly, estimateId }) {
  const money = useMoney();
  const A = (v) => amount(money.conv(v));
  const cur = money.code;
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState({ docs: false, rates: true });   // opens with Rates & fees shown
  const [hideLines, setHideLines] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const fail = useCallback((e) => { console.error('[cost-analysis] logistics', e); if (alive.current) setErr(String((e && e.message) || 'Could not reach Zoho Creator')); }, []);
  const load = useCallback(() => getLogistics(estimateId, wps && wps.lines)
    .then((r) => { if (alive.current) { setData(r); setErr(''); } })
    .catch(fail), [estimateId]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (estimateId) load(); }, [estimateId, load]);
  const save = (action, body, reload) => {
    setBusy(true);
    return saveLogistics(estimateId, action, body)
      .then((r) => (reload ? load().then(() => r) : r))
      .catch((e) => { fail(e); load(); })
      .finally(() => { if (alive.current) setBusy(false); });
  };
  const patch = (fn) => setData((d) => (d ? fn(d) : d));

  const cfg = useMemo(() => readSettings(data && data.deal), [data]);
  const margin = cfg.margin;

  // Work package lines → one shipment per vendor (as Logistics.Sync_Shipments), matched to the saved Shipment by vendor.
  const ship = useMemo(() => {
    if (!wps || !data) return null;
    const pkgs = wps.workPackages || [];
    const codeOf = new Map(pkgs.map((w) => [w.id, avCode(w.code)]));
    const seqInWp = new Map();
    const lineInfo = new Map();
    (wps.lines || []).forEach((l) => {
      const n = (seqInWp.get(l.workPackageId) || 0) + 1; seqInWp.set(l.workPackageId, n);
      lineInfo.set(l.id, { code: (codeOf.get(l.workPackageId) || 'AV') + '-' + n });
    });
    const saved = new Map((data.shipments || []).map((s) => [String(s.vendor_id), s]));
    const groups = new Map();
    (wps.lines || []).forEach((l) => {
      const vid = String((l.ids && l.ids.vendor) || '');
      if (!vid) return;
      if (!groups.has(vid)) groups.set(vid, { vid, vendor: l.vendor, lines: [] });
      groups.get(vid).lines.push(l);
    });
    const list = [...groups.values()].map((g) => {
      const s = saved.get(g.vid);
      return {
        key: g.vid, id: s ? s.id : '', no: s ? s.no : '', vendor: (s && s.vendor) || g.vendor || 'Vendor',
        origin: s ? (s.origin || s.vendor_origin || '') : '', sourcing: s ? s.sourcing : '', mode: s ? s.mode : '',
        weightKg: s ? s.weight_kg : '', ledSqm: s ? s.led_sqm : '', cbm: s ? s.cbm : '',
        forwarderId: s ? s.forwarder_id : '', forwarder: s ? s.forwarder : '', quoteAmount: s ? s.quote_amount : '', quoteFile: s ? s.quote_file : '',
        lines: g.lines.map((l) => ({
          id: l.id, workPackageId: l.workPackageId, code: (lineInfo.get(l.id) || {}).code, qty: num(l.quantity),
          text: String(l.description || [l.brand, l.model].filter(Boolean).join(' ') || l.sku || '').trim(),
          goods: num(l.quantity) * num(l.unitCost),
          customsPct: data.customs && data.customs[l.id] != null ? data.customs[l.id] : null
        }))
      };
    }).sort((a, b) => (a.no && b.no ? a.no.localeCompare(b.no) : a.no ? -1 : b.no ? 1 : a.vendor.localeCompare(b.vendor)));
    return computeShipments(list, cfg);
  }, [wps, data, cfg]);

  const transport = (data && data.transport) || [];
  const fees = (data && data.fees) || [];
  const trTotal = transportTotal(transport);
  const feTotal = feesTotal(fees);
  const shipCost = ship ? ship.total : 0;
  const totalCost = shipCost + trTotal + feTotal;
  const totalPrice = priceOf(totalCost, margin);
  const quotePrice = useMemo(() => (wps ? (wps.lines || []).reduce((s, l) => s + num(l.quantity) * num(l.unitPrice), 0) : 0), [wps]);
  const alloc = useMemo(() => (ship ? allocate((wps.workPackages || []).map((w) => ({ ...w, code: avCode(w.code) })), ship, trTotal + feTotal, margin) : null), [ship, wps, trTotal, feTotal, margin]);

  if (err && !data) return <section className="ca-card ca-pad"><div className="ca-warn">{err}</div><button type="button" className="ca-btn sm" onClick={load}>Try again</button></section>;
  if (!data || !ship) return <section className="ca-card ca-pad ca-muted">Loading logistics…</section>;

  const ro = readOnly;
  const deal = data.deal || {};
  const master = data.master || {};
  const zones = (deal.zones || []).filter((z) => z.zone);
  const zoneRate = (z) => num((zones.find((x) => x.zone === z) || {}).rate);
  const zoneLabel = (z) => { const r = zones.find((x) => x.zone === z); const city = r && r.cities && z !== 'Fork lift' ? String(r.cities).split(',')[0].trim() : ''; return city ? z + ' · ' + city : z; };
  const places = [...(data.warehouses || []), data.site].filter(Boolean);

  // ---- shipment edits ----
  const editShip = (sh, fields, reload) => {
    if (!sh.id) return;
    patch((d) => ({ ...d, shipments: d.shipments.map((s) => (s.id === sh.id ? { ...s, ...fields } : s)) }));
    save('save_shipment', { shipment_id: sh.id, fields }, reload);
  };
  const setUnit = (sh, unit) => {
    const val = unit === 'm2' ? (sh.weightKg || sh.ledSqm) : (sh.ledSqm || sh.weightKg);
    editShip(sh, unit === 'm2' ? { led_sqm: val || '', weight_kg: '' } : { weight_kg: val || '', led_sqm: '' });
  };
  const setCustoms = (line, v) => {
    patch((d) => { const c = { ...(d.customs || {}) }; if (v === '') delete c[line.id]; else c[line.id] = v; return { ...d, customs: c }; });
    save('save_line_customs', { line_id: line.id, percent: v });
  };
  const setMargin = (v) => {
    const other = (deal.other || []).map((o) => (o.setting === 'Default margin' ? { ...o, value: num(v) } : o));
    if (!other.some((o) => o.setting === 'Default margin')) other.push({ setting: 'Default margin', value: num(v) });
    const rates = { ...deal, other };
    patch((d) => ({ ...d, deal: rates }));
    save('save_rates', { scope: 'deal', rates: { freight: rates.freight || [], fees: rates.fees || [], zones: rates.zones || [], other } });
  };

  // ---- transport ----
  const saveTransport = (row) => {
    patch((d) => ({ ...d, transport: d.transport.map((t) => (t.id === row.id ? row : t)) }));
    save('transport_save', { row });
  };
  const addTransport = (rows) => {
    setBusy(true);
    Promise.all(rows.map((r) => saveLogistics(estimateId, 'transport_save', { row: r }))).then(load, fail).finally(() => setBusy(false));
  };
  const delTransport = (t) => { patch((d) => ({ ...d, transport: d.transport.filter((x) => x.id !== t.id) })); save('transport_delete', { id: t.id }); };

  // ---- fees ----
  const saveFee = (f) => { patch((d) => ({ ...d, fees: d.fees.map((x) => (x.id === f.id ? f : x)) })); save('fee_save', { row: f }); };
  const delFee = (f) => { patch((d) => ({ ...d, fees: d.fees.filter((x) => x.id !== f.id) })); save('fee_delete', { id: f.id }, !f.oneoff); };
  const addFee = () => save('fee_save', { row: { fee: 'New fee', rate: 0, qty: 1 } }, true);

  const country = String(wps.currency || '').toUpperCase() === 'SAR' ? 'KSA' : 'UAE';
  const needs = ship.needsKg;

  return (
    <div className="lg-wrap">
      {err && <div className="ca-warn">{err}</div>}

      {/* ---------- Totals ---------- */}
      <div className="lg-totals">
        <div className="lg-box"><span>Shipments price</span><b>{cur} {A(priceOf(shipCost, margin))}</b></div>
        <div className="lg-box"><span>Transport &amp; delivery price</span><b>{cur} {A(priceOf(trTotal, margin))}</b></div>
        <div className="lg-box"><span>Fees price</span><b>{cur} {A(priceOf(feTotal, margin))}</b></div>
        <div className="lg-box is-main">
          <span>Total cost</span><b>{cur} {A(totalCost)}</b><i />
          <span>Profit</span><Cell className="lg-pct" type="number" value={String(Math.round(margin * 100))} disabled={ro} onSave={setMargin} /><span>%</span>
          <b>{cur} {A(totalPrice - totalCost)}</b><i />
          <span>Total price</span><b className="lg-big">{cur} {A(totalPrice)}</b>
        </div>
        <div className="lg-box is-warn"><span>Logistics % of quote</span><b>{quotePrice > 0 ? Math.round(totalPrice * 100 / quotePrice) : 0}%</b></div>
      </div>

      {/* ---------- Settings bar ---------- */}
      <section className="lg-card">
        <div className="lg-bar is-dark">
          <b>Logistics settings</b>
          <span>Company rates · kept up to date by the Logistics team{master.updated_on ? ' · last updated ' + master.updated_on : ''}{master.updated_by ? ' · ' + master.updated_by : ''}</span>
          <span className="push" />
          <button type="button" className="lg-btn" onClick={() => setPanel((p) => ({ ...p, docs: !p.docs }))}>{panel.docs ? 'Close documents' : 'Documents'}</button>
          <button type="button" className="lg-btn" onClick={() => setPanel((p) => ({ ...p, rates: !p.rates }))}>{panel.rates ? 'Close settings' : 'Rates & fees'}</button>
        </div>
        {panel.docs && <LogisticsDocs data={data} estimateId={estimateId} shipments={ship.rows} readOnly={ro} onChanged={load} onError={fail} />}
        {panel.rates && <LogisticsRates data={data} estimateId={estimateId} readOnly={ro} onSaved={load} onError={fail} onPatch={patch} />}
      </section>

      {/* ---------- Shipments ---------- */}
      <section className="lg-card">
        <div className="lg-bar">
          <b>Shipments</b><span>{ship.rows.length} supplier{ship.rows.length === 1 ? '' : 's'} · freight and customs, split onto each work package line</span>
          <span className="push" />
          {busy && <span className="lg-saving">Saving…</span>}
          <button type="button" className="lg-btn is-ghost" onClick={() => setHideLines((v) => !v)}>{hideLines ? 'Show work package lines' : 'Hide work package lines'}</button>
          <button type="button" className="lg-btn is-ghost" onClick={() => setCollapsed((v) => !v)}>{collapsed ? 'Expand' : 'Collapse'}</button>
        </div>
        {!collapsed && (
          <div className="lg-scroll">
            <table className="lg-table lg-ship">
              <thead><tr>
                <th>Ref</th><th>Vendor</th><th className="c">Origin</th><th className="c">Sourcing</th><th className="n">Goods<br />value</th><th className="c">Mode of<br />transport</th>
                <th className="c lg-wt">Weight <i title="Actual weight in kg, or LED area in m² (× LED weight)">i</i></th>
                <th className="c lg-wt">Volume <i title="Optional: CBM gives the volumetric weight">i</i><br />CBM</th>
                <th className="n lg-ch">Chargeable <i title="Highest of actual, LED and volumetric weight">i</i><br />kg</th><th className="n lg-ch">Rate<br />per kg</th>
                <th className="n lg-ch">Freight<br />cost</th><th className="c">Customs<br />%</th><th className="n">Customs<br />cost</th><th className="n">Total<br />cost</th>
                <th className="n">2.0 Price<br /><small>{Math.round(margin * 100)}% margin</small></th><th className="c">Forwarder<br />quote</th>
              </tr></thead>
              <tbody>
                {!ship.rows.length && <tr><td colSpan={16} className="ca-empty">No supplier lines yet. Add work package lines with a vendor and save the cost analysis.</td></tr>}
                {ship.rows.map((sh, i) => {
                  const off = !sh.id || ro;
                  const unit = num(sh.ledSqm) > 0 && !(num(sh.weightKg) > 0) ? 'm2' : 'kg';
                  const freightMode = FREIGHT_MODES.includes(sh.mode);
                  const sc = sourcingOf(sh.sourcing);
                  return [
                    <tr key={sh.key} className={'lg-sh' + (sh.needsKg ? ' is-needs' : '')}>
                      <td><b className="lg-ref">{sh.no || 'SH-' + String(i + 1).padStart(2, '0')}</b><small className="lg-lines">{sh.lines.length} line{sh.lines.length === 1 ? '' : 's'}</small></td>
                      <td><b>{sh.vendor}</b>{!sh.id && <small className="lg-note">Save the cost analysis to add this shipment</small>}</td>
                      <td><Cell className="lg-origin" value={sh.origin} placeholder="Origin" disabled={off} onSave={(v) => editShip(sh, { origin: v })} /></td>
                      <td><select className={'lg-sel lg-src is-' + (sc ? sc.tone : 'none')} value={sh.sourcing || ''} disabled={off} onChange={(e) => editShip(sh, { sourcing: e.target.value }, true)}>
                        <option value="">Sourcing</option>{SOURCING.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                        {sh.sourcing && !sc && <option value={sh.sourcing}>{sh.sourcing}</option>}</select></td>
                      <td className="n b">{A(sh.goods)}</td>
                      <td><select className="lg-sel lg-mode" value={sh.mode || ''} disabled={off} onChange={(e) => editShip(sh, { mode: e.target.value }, true)}>
                        <option value="">Select</option>{MODES.map((m) => <option key={m} value={m}>{m}</option>)}</select></td>
                      <td className="lg-wt"><span className="lg-wtc">
                        <Cell type="number" className="lg-num" value={unit === 'm2' ? sh.ledSqm : sh.weightKg} placeholder={sh.needsKg ? 'req.' : ''} invalid={sh.needsKg} disabled={off}
                          onSave={(v) => editShip(sh, unit === 'm2' ? { led_sqm: v } : { weight_kg: v })} />
                        <select className="lg-sel lg-unit" value={unit} disabled={off} onChange={(e) => setUnit(sh, e.target.value)}><option value="kg">kg</option><option value="m2">m²</option></select>
                      </span></td>
                      <td className="lg-wt"><Cell type="number" className="lg-num" value={sh.cbm} placeholder={freightMode ? 'opt.' : ''} disabled={off} onSave={(v) => editShip(sh, { cbm: v })} /></td>
                      <td className="n b lg-ch">{sh.needsKg || blank(sh.chargeable) ? '–' : amount(sh.chargeable)}</td>
                      <td className="n lg-ch">{!freightMode || sh.needsKg ? '–' : sh.quoted ? 'Quote' : sh.rate}</td>
                      <td className={'n b lg-ch' + (sh.quoted ? ' is-quote' : '') + (sh.needsKg ? ' is-needs' : '')}>{sh.needsKg ? 'needs kg' : freightMode ? A(sh.freight) : '–'}</td>
                      <td />
                      <td className="n b">{sh.customs ? A(sh.customs) : '–'}</td>
                      <td className="n b">{sh.total ? A(sh.total) : '–'}</td>
                      <td className={'n b lg-price' + (sh.goods > 0 && sh.price * 100 / sh.goods > QUOTE_SHARE_WARN ? ' is-high' : '')}>{sh.price ? A(sh.price) : '–'}</td>
                      <td className="c">{freightMode && <QuoteButton sh={sh} data={data} estimateId={estimateId} disabled={off} onSaved={load} onError={fail} money={money} />}</td>
                    </tr>,
                    ...(hideLines ? [] : sh.lines.map((l) => (
                      <tr key={sh.key + '|' + l.id} className="lg-line">
                        <td /><td colSpan={3}><span className="lg-ltxt"><b>{l.code}</b> {l.text}<em> · qty {amount(l.qty)}</em></span></td>
                        <td className="n">{A(l.goods)}</td><td /><td className="lg-wt" /><td className="lg-wt" /><td className="lg-ch" /><td className="lg-ch" />
                        <td className="n lg-ch">{sh.needsKg || !freightMode ? '–' : A(l.freight)}</td>
                        <td className="c"><Cell type="number" className="lg-num lg-pctin" value={l.customsPct == null ? String(l.pct) : l.customsPct} disabled={ro || !isSaved(l.id) || !data.docsReady} onSave={(v) => setCustoms(l, v)} /></td>
                        <td className="n">{l.customs ? A(l.customs) : '–'}</td>
                        <td className="n b">{l.total ? A(l.total) : '–'}</td>
                        <td className={'n lg-price' + (l.goods > 0 && l.price * 100 / l.goods > QUOTE_SHARE_WARN ? ' is-high' : '')}>{l.price ? A(l.price) : '–'}</td>
                        <td />
                      </tr>
                    )))
                  ];
                })}
              </tbody>
              <tfoot><tr>
                <td colSpan={4}>{needs.length > 0 && <span className="lg-chip is-bad">{needs.map((s) => s.vendor).join(', ')} · needs a weight</span>}</td>
                <td className="n">{A(ship.goods)}</td><td colSpan={5} /><td className="n">{A(ship.freight)}</td><td /><td className="n">{A(ship.customs)}</td>
                <td className="n">{A(ship.total)}</td><td className="n">{A(ship.price)}</td><td />
              </tr></tfoot>
            </table>
          </div>
        )}
      </section>

      {/* ---------- Local transport & delivery ---------- */}
      <section className="lg-card">
        <div className="lg-bar">
          <b>Local transport &amp; delivery to site</b><span>Port / airport collection and supplier pickups to our warehouse, then our warehouse to site</span>
          <span className="push" />
          {!ro && <button type="button" className="lg-btn is-ghost" onClick={() => addTransport([{ movement: 'Delivery to site', from: places[0] || '', to: data.site || '', zone: 'Zone 1', qty: 1, rate: zoneRate('Zone 1'), sort: transport.length + 1 }])}>+ Add</button>}
        </div>
        <div className="lg-scroll">
          <table className="lg-table lg-tr">
            <thead><tr><th>Movement</th><th>From</th><th>To</th><th>Zone</th><th className="c">Trips / qty</th><th className="n">Rate</th><th className="n">Total</th><th /></tr></thead>
            <tbody>
              {!transport.length && (
                <tr><td colSpan={8} className="ca-empty">No movements yet.
                  {!ro && ship.rows.length > 0 && <> <button type="button" className="lg-link" onClick={() => addTransport(suggestTransport(ship, { warehouses: data.warehouses || [], site: data.site }, zones))}>Add the usual movements from the shipments</button></>}
                </td></tr>
              )}
              {transport.map((t) => {
                const opts = places.includes(t.to) || !t.to ? places : [t.to, ...places];
                return (
                  <tr key={t.id}>
                    <td><Cell className="lg-mv" value={t.movement} placeholder="Movement" disabled={ro} onSave={(v) => saveTransport({ ...t, movement: v })} /></td>
                    <td><Cell value={t.from} disabled={ro} onSave={(v) => saveTransport({ ...t, from: v })} /></td>
                    <td><select className="lg-sel lg-to" value={t.to || ''} disabled={ro} onChange={(e) => saveTransport({ ...t, to: e.target.value })}>
                      <option value="">Select</option>{opts.map((p) => <option key={p} value={p}>{p}</option>)}</select></td>
                    <td>{t.zone === 'Fork lift' ? <span className="ca-muted">Per use</span> : (
                      <select className="lg-sel lg-zone" value={t.zone || ''} disabled={ro} onChange={(e) => saveTransport({ ...t, zone: e.target.value, rate: zoneRate(e.target.value) })}>
                        <option value="">Zone</option>{zones.filter((z) => z.zone !== 'Fork lift').map((z) => <option key={z.zone} value={z.zone}>{zoneLabel(z.zone)}</option>)}</select>)}</td>
                    <td className="c"><Cell type="number" className="lg-num lg-qty" value={String(t.qty ?? 1)} disabled={ro} onSave={(v) => saveTransport({ ...t, qty: num(v) })} /></td>
                    <td className="n">{A(t.rate)}</td>
                    <td className="n b">{A(num(t.qty) * num(t.rate))}</td>
                    <td className="c">{!ro && <button type="button" className="lg-x" aria-label="Remove" onClick={() => delTransport(t)}>×</button>}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><td colSpan={6}>Local transport &amp; delivery total</td><td className="n">{A(trTotal)}</td><td /></tr></tfoot>
          </table>
        </div>
      </section>

      {/* ---------- Fees ---------- */}
      <section className="lg-card">
        <div className="lg-bar">
          <b>Fees</b><span>Per shipment · qty = shipments that need it · {country === 'UAE' ? 'UAE (DXB)' : 'KSA'} fees</span>
          <span className="push" />
          <span className="lg-seg">
            <button type="button" className={country === 'UAE' ? 'is-on' : ''} disabled={country !== 'UAE'} title={country !== 'UAE' ? 'This quote is for KSA' : ''}>UAE</button>
            <button type="button" className={country === 'KSA' ? 'is-on' : ''} disabled={country !== 'KSA'} title={country !== 'KSA' ? 'This quote is for the UAE' : ''}>KSA</button>
          </span>
        </div>
        <div className="lg-scroll">
          <table className="lg-table lg-fee">
            <thead><tr><th>Fee</th><th>Applies to</th><th className="n">Rate {cur}</th><th className="c">Qty</th><th className="n">Total {cur}</th><th /></tr></thead>
            <tbody>
              {!fees.length && <tr><td colSpan={6} className="ca-empty">No fees yet. Fees come from the rates once a shipment has its mode of transport.</td></tr>}
              {fees.map((f) => (
                <tr key={f.id}>
                  <td>{f.oneoff ? <Cell className="lg-mv" value={f.fee} disabled={ro} onSave={(v) => saveFee({ ...f, fee: v })} /> : <b>{f.fee}</b>}</td>
                  <td className="ca-muted">{f.applies}</td>
                  <td className="n">{f.oneoff ? <Cell type="number" className="lg-num" value={String(f.rate ?? 0)} disabled={ro} onSave={(v) => saveFee({ ...f, rate: num(v) })} /> : A(f.rate)}</td>
                  <td className="c"><Cell type="number" className="lg-num lg-qty" value={String(f.qty ?? 1)} disabled={ro} onSave={(v) => saveFee({ ...f, qty: num(v) })} /></td>
                  <td className="n b">{A(num(f.qty) * num(f.rate))}</td>
                  <td className="c">{!ro && <button type="button" className="lg-x" aria-label="Remove" onClick={() => delFee(f)}>×</button>}</td>
                </tr>
              ))}
              {!ro && <tr className="lg-addrow"><td colSpan={6}><button type="button" className="lg-dash" onClick={addFee}>+ Add fee</button><span className="ca-muted">One-off fee for this deal · add it to Rates &amp; fees to keep it for future deals</span></td></tr>}
            </tbody>
            <tfoot><tr><td colSpan={4}>Fees total</td><td className="n">{A(feTotal)}</td><td /></tr></tfoot>
          </table>
        </div>
      </section>

      {/* ---------- Cost allocation per work package ---------- */}
      <section className="lg-card">
        <div className="lg-bar"><b>Cost allocation per work package</b><span>Freight &amp; customs follow the lines · fees, transport &amp; site delivery split by goods value · price at {Math.round(margin * 100)}% margin</span></div>
        <div className="lg-scroll">
          <table className="lg-table lg-alloc">
            <thead><tr><th>Work package</th><th className="n">Goods value</th><th className="n">Freight &amp; customs</th><th className="n">Fees, transport &amp; site</th><th className="n">Logistics cost</th><th className="n">2.0 Price<br /><small>{Math.round(margin * 100)}% margin</small></th><th className="n">% of goods</th></tr></thead>
            <tbody>
              {!alloc.rows.length && <tr><td colSpan={7} className="ca-empty">Nothing to split yet.</td></tr>}
              {alloc.rows.map((w) => (
                <tr key={w.id}><td><b className="lg-ref">{w.code}</b> {w.name}</td><td className="n">{A(w.goods)}</td><td className="n">{A(w.direct)}</td><td className="n">{A(w.shared)}</td>
                  <td className="n b">{A(w.cost)}</td><td className="n b lg-price">{A(w.price)}</td><td className={'n' + (w.ofGoods > QUOTE_SHARE_WARN ? ' lg-bad' : '')}>{w.ofGoods.toFixed(1)}%</td></tr>
              ))}
            </tbody>
            <tfoot><tr><td>Logistics for this quote</td><td className="n">{A(alloc.goods)}</td><td className="n">{A(alloc.direct)}</td><td className="n">{A(alloc.shared)}</td>
              <td className="n">{A(alloc.cost)}</td><td className="n lg-big">{cur} {A(alloc.price)}</td><td className="n">{alloc.ofGoods.toFixed(1)}%</td></tr></tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
export default memo(LogisticsView);
