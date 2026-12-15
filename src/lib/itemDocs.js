/* Item documents (hardware list → Spec Sheet / Certifications). Creator stores a file as "<timestamp>_<name>"
   (sometimes as a download path ending in "filepath=<timestamp>_<name>"); people see only <name>. */
export const docName = (value) => {
  let v = String(value || '').trim();
  if (!v) return '';
  if (v.includes('filepath=')) v = v.split('filepath=').pop();
  try { v = decodeURIComponent(v); } catch (e) { /* already plain */ }
  v = v.split('/').pop();
  return v.replace(/^\d{6,}_/, '');
};
export const DOC_FIELDS = [
  { key: 'specSheet', field: 'Spec_Sheet', label: 'Spec Sheet', folder: 'Spec Sheets' },
  { key: 'certifications', field: 'Certifications', label: 'Certifications', folder: 'Certifications' }
];
