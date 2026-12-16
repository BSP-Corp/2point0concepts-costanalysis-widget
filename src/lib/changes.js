// Rich-text comparison that ignores markup-only noise (whitespace between tags, empty paragraphs).
export const sameScope = (a, b) => {
  const norm = (h) => String(h || '').replace(/>\s+</g, '><').replace(/<p>(<br\s*\/?>)?<\/p>/gi, '').replace(/&nbsp;/g, ' ').trim();
  return norm(a) === norm(b);
};

/* What changed in the selected version, and which version-control action that means.
   - "update": only FIRST values were entered (an empty field got a value, or lines were added to a version that had none)
   - "create": an existing value was changed/cleared, an existing line was deleted, or lines were added next to existing ones
              → saved as the next version (previous versions stay untouched)
   - null    : no real change (editing a value back to the original is not a change) → nothing to save */
export const LINE_FIELDS = ['vendor', 'category', 'type', 'brand', 'model', 'sku', 'description', 'uom', 'division', 'extendedWarranty', 'quantity', 'markup', 'unitCost', 'unitPrice'];
const NUMERIC = new Set(['quantity', 'markup', 'unitCost', 'unitPrice', 'extendedWarranty']);

const isEmpty = (f, v) => (NUMERIC.has(f) ? !(Number(v) > 0) : String(v == null ? '' : v).trim() === '');
const same = (f, a, b) => (NUMERIC.has(f)
  ? Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.005
  : String(a == null ? '' : a).trim() === String(b == null ? '' : b).trim());

// Field-level differences between an original Creator line and its edited copy.
export function lineDiff(orig, cur) {
  return LINE_FIELDS.filter((f) => !same(f, orig[f], cur[f])).map((f) => ({ field: f, from: orig[f], to: cur[f], first: isEmpty(f, orig[f]) && !isEmpty(f, cur[f]) }));
}

/* originals: Creator lines of the version; edits: {id: line}; removed: [ids]; drafts: new lines */
export function versionChanges({ originals, edits, removed, drafts, scopeChanged, renamed, milestonesChanged, reordered }) {
  const reasons = [];
  let firstValues = 0;
  const editedIds = [];
  (originals || []).forEach((o) => {
    if ((removed || []).includes(o.id)) { reasons.push({ kind: 'deleted', id: o.id }); return; }
    const e = edits && edits[o.id];
    if (!e) return;
    const d = lineDiff(o, e);
    if (!d.length) return;
    editedIds.push(o.id);
    d.forEach((x) => { if (x.first) firstValues += 1; else reasons.push({ kind: 'changed', id: o.id, field: x.field }); });
  });
  const added = (drafts || []).length;
  if (added && (originals || []).length) reasons.push({ kind: 'added-to-existing', count: added });
  // Renaming an AV package that already has saved lines changes an existing value → next version.
  const renames = (renamed || []).length;
  (renamed || []).forEach((id) => reasons.push({ kind: 'renamed', id }));
  // Scope edits are saved into the same quote: they count as changes but never force a new version on their own.
  const scopes = (scopeChanged || []).length;
  // Payment milestone edits are saved into the same quote, like scopes.
  const milestones = milestonesChanged ? 1 : 0;
  // A new AV package order (drag-and-drop) is saved into the same quote, like scopes.
  const order = reordered ? 1 : 0;
  const count = (removed || []).length + editedIds.length + added + scopes + renames + milestones + order;
  const action = count === 0 ? null : reasons.length ? 'create' : 'update';
  return { action, count, added, edited: editedIds.length, removed: (removed || []).length, scopes, milestones, renamed: renames, reordered: order, firstValues, editedIds, reasons };
}
