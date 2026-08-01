// printables.js — PURE: build printable HTML from a kitchen. Two outputs:
// a one-page "where everything lives" summary, and a grid of shelf-edge labels.
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Lives entries may be strings or {name, bestBefore}; resolve the display name.
function itemName(item) {
  if (item && typeof item === 'object') return String(item.name || '');
  return String(item == null ? '' : item);
}

export function buildSummarySheet(kitchen) {
  const k = (kitchen && kitchen.kitchen) || { name: '', walls: [] };
  const walls = k.walls || [];
  const body = walls.length
    ? walls.map((w) => {
        const cabs = (w.hotspots || []).map((h) => {
          const lives = (h.lives || []).map(itemName).filter(Boolean);
          return `<div class="p-cab"><h3><span class="p-badge">${esc(h.badge)}</span> ${esc(h.name || 'Cabinet')}</h3>${
            lives.length ? `<p>${lives.map(esc).join(', ')}</p>` : ''
          }${h.cleanup ? `<p class="p-note">${esc(h.cleanup)}</p>` : ''}</div>`;
        }).join('');
        return `<section class="p-wall"><h2>${esc(w.label || 'Wall')}</h2>${cabs || '<p class="p-note">No cabinets yet.</p>'}</section>`;
      }).join('')
    : '<p class="p-note">No cabinets yet.</p>';
  return `<div class="print-summary"><h1>${esc(k.name || 'My Kitchen')}</h1><p class="p-sub">Where everything lives</p>${body}</div>`;
}

export function buildLabelSheet(kitchen) {
  const k = (kitchen && kitchen.kitchen) || { name: '', walls: [] };
  const labels = [];
  for (const w of k.walls || []) {
    for (const h of w.hotspots || []) {
      labels.push(`<div class="p-label"><span class="p-label-badge">${esc(h.badge)}</span><span class="p-label-name">${esc(h.name || 'Cabinet')}</span><span class="p-label-wall">${esc(w.label || '')}</span></div>`);
    }
  }
  const grid = labels.length ? labels.join('') : '<p class="p-note">No cabinets to label yet.</p>';
  return `<div class="print-labels"><div class="p-label-grid">${grid}</div></div>`;
}

export function countLabels(kitchen) {
  const k = (kitchen && kitchen.kitchen) || { walls: [] };
  let n = 0;
  for (const w of k.walls || []) n += (w.hotspots || []).length;
  return n;
}

export function buildPrintableDocument(kitchen) {
  return `<div class="print-root">${buildSummarySheet(kitchen)}<div class="p-pagebreak"></div>${buildLabelSheet(kitchen)}</div>`;
}
