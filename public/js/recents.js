// recents.js — PURE: recent and pinned search terms. State is an array of
// { term, pinned }. Newest first. Pinned entries are never dropped by the cap.
const norm = (s) => String(s || '').toLowerCase().trim();

export function add(list, term, cap = 6) {
  const t = String(term || '').trim();
  if (!t) return Array.isArray(list) ? list.slice() : [];
  const prev = (Array.isArray(list) ? list : []).filter((x) => norm(x.term) !== norm(t));
  const wasPinned = (Array.isArray(list) ? list : []).some((x) => norm(x.term) === norm(t) && x.pinned);
  const next = [{ term: t, pinned: wasPinned }, ...prev];
  // Trim only unpinned beyond the cap.
  const pinned = next.filter((x) => x.pinned);
  const unpinned = next.filter((x) => !x.pinned).slice(0, cap);
  // Preserve newest-first order across both groups.
  return next.filter((x) => pinned.includes(x) || unpinned.includes(x));
}

export function pin(list, term) {
  return (list || []).map((x) => (norm(x.term) === norm(term) ? { ...x, pinned: true } : x));
}
export function unpin(list, term) {
  return (list || []).map((x) => (norm(x.term) === norm(term) ? { ...x, pinned: false } : x));
}
export function remove(list, term) {
  return (list || []).filter((x) => norm(x.term) !== norm(term));
}
// Pinned first (in their order), then the rest.
export function ordered(list) {
  const l = list || [];
  return [...l.filter((x) => x.pinned), ...l.filter((x) => !x.pinned)];
}
