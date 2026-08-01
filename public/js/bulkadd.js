// bulkadd.js — PURE: parse a pasted multiline list into clean items.
export function parseItems(text, opts) {
  const caseSensitive = !!(opts && opts.caseSensitive);
  const lines = String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const line of lines) {
    const key = caseSensitive ? line : line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

export function parseStats(text) {
  const lines = String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const unique = parseItems(text).length;
  return { lines: lines.length, unique, duplicates: lines.length - unique };
}
