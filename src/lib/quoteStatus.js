// Quote status targets for the Mark sent / Approve buttons, picked from the Creator Status list (Module "Quotation").
// Matched by meaning so renamed statuses keep working; no match → the button stays disabled.
export const quoteStatusList = (costing) => [...new Set([...(costing.quoteStatuses || []), ...(costing.quotes || []).map((q) => q.status)].filter(Boolean))];
export const sentStatusOf = (list) => list.find((s) => /\bsent\b|submit/i.test(s)) || '';
export const approvedStatusOf = (list) => list.find((s) => /approv/i.test(s)) || list.find((s) => /accept/i.test(s)) || '';   // prefer "Approved"
export const declinedStatusOf = (list) => list.find((s) => /declin/i.test(s)) || list.find((s) => /reject/i.test(s)) || '';   // prefer "Declined"
// Approved / declined versions are final: no further status change, approval or decline.
export const isApprovedStatus = (s) => /accept|approv/i.test(String(s || ''));
export const isDeclinedStatus = (s) => /declin|reject/i.test(String(s || ''));
export const isFinalStatus = (s) => isApprovedStatus(s) || isDeclinedStatus(s);
