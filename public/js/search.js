// search.js — PURE "where does it live?" index and query.
// Forgiving retrieval: exact + substring, a built-in kitchen synonym dictionary
// (English <-> common Hindi/desi terms), and typo tolerance. No dependencies.

// Bidirectional synonym groups. A query matching any member searches for all members,
// so a label of "Turmeric" is found by "haldi", and "pressure cooker" by "cooker".
const SYN = [
  ['turmeric', 'haldi'],
  ['coriander', 'dhania', 'cilantro'],
  ['cumin', 'jeera'],
  ['mustard', 'rai', 'sarson'],
  ['asafoetida', 'hing'],
  ['ghee', 'clarified butter'],
  ['besan', 'gram flour', 'chickpea flour'],
  ['rava', 'sooji', 'suji', 'semolina'],
  ['poha', 'flattened rice'],
  ['murmura', 'puffed rice'],
  ['toor', 'arhar', 'pigeon pea'],
  ['moong', 'mung', 'green gram'],
  ['masoor', 'red lentil'],
  ['urad', 'black gram'],
  ['rajma', 'kidney beans'],
  ['chana', 'chole', 'kabuli', 'chickpea'],
  ['methi', 'fenugreek'],
  ['elaichi', 'cardamom'],
  ['dalchini', 'cinnamon'],
  ['laung', 'clove'],
  ['tej patta', 'bay leaf'],
  ['pressure cooker', 'cooker'],
  ['tawa', 'griddle'],
  ['kadai', 'kadhai', 'wok'],
  ['belan', 'rolling pin'],
  ['atta', 'wheat flour'],
  ['maida', 'all purpose flour', 'plain flour'],
  ['dahi', 'curd', 'yogurt'],
  ['mirch', 'chili', 'chilli'],
  ['kali mirch', 'black pepper'],
  ['namak', 'salt'],
  ['cheeni', 'chini', 'sugar'],
  ['chai', 'tea'],
  ['gud', 'gur', 'jaggery'],
  ['sabudana', 'sago', 'tapioca'],
  ['tel', 'cooking oil', 'oil'],
  ['dal', 'dhal', 'lentil', 'lentils'],
];

function norm(s) { return String(s || '').toLowerCase().trim(); }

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

// Expand a query into the set of terms to look for, pulling in synonyms.
function expand(n) {
  const terms = new Set([n]);
  const tokens = n.split(/\s+/).filter(Boolean);
  tokens.forEach((t) => terms.add(t));
  for (const group of SYN) {
    const hit = group.some((m) => n === m || n.includes(m) || m.includes(n) || tokens.includes(m));
    if (hit) group.forEach((m) => terms.add(m));
  }
  return [...terms].filter(Boolean);
}

// Levenshtein distance for short strings (typo tolerance).
function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[n];
}

function scoreEntry(label, terms) {
  let score = 0;
  for (const t of terms) {
    const idx = label.indexOf(t);
    if (idx === 0) score = Math.max(score, 100);
    else if (idx > 0) score = Math.max(score, 80);
  }
  if (score === 0) {
    const labelTokens = label.split(/\s+/).filter(Boolean);
    for (const t of terms) {
      if (t.length < 3) continue; // don't fuzzy-match tiny tokens
      for (const lt of labelTokens) {
        if (lt.startsWith(t) || t.startsWith(lt)) { score = Math.max(score, 60); continue; }
        const tol = t.length <= 4 ? 1 : 2;
        const d = lev(t, lt);
        if (d <= tol) score = Math.max(score, 55 - d * 5);
      }
    }
  }
  return score;
}

export function query(index, q) {
  const n = norm(q);
  if (!n) return [];
  const terms = expand(n);
  const scored = [];
  for (const e of index) {
    const score = scoreEntry(norm(e.label), terms);
    if (score > 0) scored.push({ e, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 20).map((s) => s.e);
}
