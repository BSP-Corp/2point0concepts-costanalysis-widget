const n0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const n2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dt = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
const d = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

export const amount = (v) => n0.format(Math.round(Number(v) || 0));
export const amount2 = (v) => n2.format(Number(v) || 0);
// Package codes are shown as AV01, AV02… (Creator may still send WP01…).
export const avCode = (c) => String(c == null ? '' : c).replace(/^WP/i, 'AV');
export const pct = (v) => (v == null ? '—' : n2.format(v) + '%');
export const dateTime = (iso) => (iso ? dt.format(new Date(iso)) : '');
export const date = (iso) => (iso ? d.format(new Date(iso)) : '');

// Warranty years: 1 → "1 Year", 2 → "2 Years"; empty / 0 → fallback. A non-numeric legacy text is shown as it is.
export const yearsText = (v, fallback = '—') => {
  if (v === '' || v == null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  return n > 0 ? n + (n === 1 ? ' Year' : ' Years') : fallback;
};
