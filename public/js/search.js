// search.js — PURE "where does it live?" index and query.
export function buildIndex(kitchen) {
  const entries = [];
  for (const wall of kitchen.kitchen.walls) {
    for (const hs of wall.hotspots) {
      const base = {
        wallId: wall.id,
        wallLabel: wall.label,
        hotspotId: hs.id,
        badge: hs.badge,
        cabinetName: hs.name || 'Unnamed cabinet',
      };
      entries.push({ ...base, label: hs.name || 'Unnamed cabinet', kind: 'cabinet' });
      for (const item of hs.lives || []) {
        entries.push({ ...base, label: item, kind: 'item' });
      }
    }
  }
  return entries;
}

export function query(index, q) {
  const n = String(q || '').toLowerCase().trim();
  if (!n) return [];
  return index
    .filter((e) => e.label.toLowerCase().includes(n))
    .sort((a, b) => a.label.toLowerCase().indexOf(n) - b.label.toLowerCase().indexOf(n))
    .slice(0, 20);
}
