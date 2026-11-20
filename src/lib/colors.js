/* Tints computed in JS (plain rgba), not with CSS color-mix(): color-mix + var() becomes transparent in browsers
   without color-mix support (e.g. older Safari in the Creator iframe) — which hid the Add Cost Line Item button. */
export function rgba(hex, alpha) {
  const h = String(hex || '#64748b').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
}

// AV package colours — same order as the client prototype (AV_PACKAGE_COLORS in CostAnalysis.tsx):
// blue, violet, fuchsia, rose, orange, amber, lime, emerald. `ink` = text colour on the solid colour.
export const AV_PACKAGES = [
  { solid: '#2563eb', dark: '#1d4ed8', ink: '#ffffff' },
  { solid: '#7c3aed', dark: '#6d28d9', ink: '#ffffff' },
  { solid: '#c026d3', dark: '#a21caf', ink: '#ffffff' },
  { solid: '#e11d48', dark: '#be123c', ink: '#ffffff' },
  { solid: '#ea580c', dark: '#c2410c', ink: '#ffffff' },
  { solid: '#f59e0b', dark: '#d97706', ink: '#0f172a' },
  { solid: '#65a30d', dark: '#4d7c0f', ink: '#ffffff' },
  { solid: '#059669', dark: '#047857', ink: '#ffffff' }
];

// CSS variables for an AV package card. Every package uses the same standard colour (index kept for callers).
export function packageVars(index) {   // eslint-disable-line no-unused-vars
  const c = AV_PACKAGES[0];
  return {
    '--accent': c.solid, '--accent-dark': c.dark, '--accent-ink': c.ink,
    '--accent-soft': rgba(c.solid, 0.12), '--accent-tint': rgba(c.solid, 0.045), '--accent-tint-2': rgba(c.solid, 0.08),
    '--accent-line': rgba(c.solid, 0.45), '--accent-ring': rgba(c.solid, 0.22), '--accent-glow': rgba(c.solid, 0.45)
  };
}

// Chip / row colours from one category or milestone colour.
export const chipVars = (hex) => ({ '--c': hex, '--c-soft': rgba(hex, 0.13), '--c-tint': rgba(hex, 0.07), '--c-glow': rgba(hex, 0.6) });
