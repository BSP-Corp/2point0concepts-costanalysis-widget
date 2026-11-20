/* Categories come from Creator (Widget.get_cost_analysis → costing.categories, Category form order).
   Colours are presentation only: assigned by position in that list, so any new category gets one automatically. */
const PALETTE = ['#6366f1', '#0ea5e9', '#a855f7', '#f59e0b', '#14b8a6', '#f43f5e', '#22c55e', '#ec4899', '#8b5cf6', '#06b6d4'];
export const UNCATEGORISED_COLOR = '#94a3b8';

let order = [];   // [{id, name}]
export function setCategories(list) { order = Array.isArray(list) ? list.filter((c) => c && c.name) : []; }
export function categoryList() { return order; }
export function categoryColor(name) {
  const i = order.findIndex((c) => c.name.toLowerCase() === String(name || '').toLowerCase());
  return i < 0 ? UNCATEGORISED_COLOR : PALETTE[i % PALETTE.length];
}
export function categoryIdOf(name) {
  const hit = order.find((c) => c.name.toLowerCase() === String(name || '').toLowerCase());
  return hit ? hit.id : '';
}
