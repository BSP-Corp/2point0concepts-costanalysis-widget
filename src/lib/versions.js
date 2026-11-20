// Version control: the Versions lookup display value (Quote_No - Version) sent by Creator as versions[].label,
// else V<n> (n = Version_No / normalised position — never a record ID).
export const versionNameOf = (v) => (v ? (v.label && String(v.label).trim()) || 'V' + v.version : '');
export const versionLabelOf = (v) => (v ? versionNameOf(v) + (v.isCurrent ? ' · Current' : v.name ? ' · ' + v.name : '') : '');
