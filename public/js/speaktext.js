// speaktext.js — PURE: turn a search result into a natural, speakable sentence.
export function formatResultSentence(r) {
  if (!r || typeof r !== 'object') return '';
  const item = String(r.label || '').trim();
  if (!item) return '';
  const cab = String(r.cabinetName || '').trim();
  const wall = String(r.wallLabel || '').trim();
  let s = item;
  if (cab && cab.toLowerCase() !== item.toLowerCase()) s += ' is in the ' + cab;
  else s += ' is here';
  if (wall) s += ', on the ' + wall;
  return s + '.';
}
