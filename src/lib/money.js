/* Display currency. Creator sends every amount in the estimate's base currency (context.currency);
   the user picks AED / SAR / USD and every amount is converted once, here, with the same rate.
   Rates per 1 USD = the official pegs used by the Creator functions (AED 3.6725, SAR 3.75). */
import { createContext, useContext } from 'react';

export const RATES = { USD: 1, AED: 3.6725, SAR: 3.75 };
// Same order as the client prototype's Display currency toggle.
export const CURRENCIES = [
  { code: 'USD', label: 'USD', name: 'US Dollar' },
  { code: 'AED', label: 'AED', name: 'UAE Dirham' },
  { code: 'SAR', label: 'SAR', name: 'Saudi Riyal' }
];
// The quote's country decides the currencies offered: UAE → AED + USD, KSA → SAR + USD (base = the country's currency).
export const currenciesFor = (base) => CURRENCIES.filter((c) => c.code === 'USD' || c.code === base);

// Decimal places per currency from the ISO 4217 data built into the browser (AED/SAR/USD 2, BHD/KWD/OMR 3, JPY 0),
// so a new currency or a rate change never needs a code change. Formatting rounds only at display time;
// conversions keep full precision (no intermediate rounding).
const decimalsCache = new Map();
export function decimalsOf(code) {
  if (!decimalsCache.has(code)) {
    let d = 2;
    try { d = new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits; } catch (e) { /* unknown code → 2 */ }
    decimalsCache.set(code, d);
  }
  return decimalsCache.get(code);
}
const formatters = new Map();
function formatterOf(code) {
  if (!formatters.has(code)) {
    const d = decimalsOf(code);
    formatters.set(code, new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  }
  return formatters.get(code);
}
// Round half away from zero at `d` decimals (EPSILON guards cases like 1.005 → 1.01).
const roundTo = (x, d) => { const p = 10 ** d; return Math.sign(x) * Math.round((Math.abs(x) + Number.EPSILON) * p) / p; };

export function makeMoney(base, code) {
  const from = RATES[base] ? base : 'AED';
  const to = RATES[code] ? code : from;
  const factor = RATES[to] / RATES[from];
  return {
    base: from,
    code: to,
    factor,
    conv: (v) => (Number(v) || 0) * factor,                 // base → display
    back: (v) => (Number(v) || 0) / factor,                 // display → base (edited values)
    decimals: decimalsOf(to),
    baseDecimals: decimalsOf(from),
    fmt: (v) => formatterOf(to).format((Number(v) || 0) * factor),        // formatted display amount, currency decimals
    input: (v) => roundTo((Number(v) || 0) * factor, decimalsOf(to)),     // value shown in an input, currency decimals
    rateText: from === to ? '' : '1 ' + from + ' = ' + (RATES[to] / RATES[from]).toFixed(4) + ' ' + to
  };
}

const MoneyContext = createContext(makeMoney('AED', 'AED'));
export const MoneyProvider = MoneyContext.Provider;
export const useMoney = () => useContext(MoneyContext);
