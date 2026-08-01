// datamenu.js — BROWSER: export, import, download static site, load example, reset.
import { exportBundle, importBundle } from './model.js';
import { allImagesAsDataUrls, dataUrlToBlob, putImage, saveKitchen, resetAll } from './store.js';
import { generateSite } from './sitegen.js';
import { listTemplates, getTemplate } from './templates.js';

export function wireDataMenu({ getState, setState }) {
  const dialog = document.getElementById('data-dialog');
  document.getElementById('data-btn').addEventListener('click', () => dialog.showModal());

  document.getElementById('export-btn').addEventListener('click', async () => {
    const state = getState();
    const images = await allImagesAsDataUrls(state);
    downloadText(exportBundle(state, images), safeName(state.kitchen.name) + '.kitchen.json', 'application/json');
  });

  const fileInput = document.getElementById('import-file');
  document.getElementById('import-btn').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const text = await file.text();
    let bundle;
    try { bundle = importBundle(text); } catch (err) { alert('That file could not be read: ' + err.message); return; }
    for (const [id, dataUrl] of Object.entries(bundle.images)) {
      await putImage(id, await dataUrlToBlob(dataUrl));
    }
    saveKitchen(bundle.kitchen);
    setState(bundle.kitchen);
    dialog.close();
  });

  document.getElementById('download-btn').addEventListener('click', async () => {
    const state = getState();
    const images = await allImagesAsDataUrls(state);
    const [css, viewerJs] = await Promise.all([
      fetch('styles.css').then((r) => r.text()),
      buildEmbeddedViewer(),
    ]);
    const html = generateSite(state, images, { css, viewerJs });
    downloadText(html, safeName(state.kitchen.name) + '.html', 'text/html');
  });

  document.getElementById('example-btn').addEventListener('click', async () => {
    const bundle = importBundle(await fetch('examples/demo.json').then((r) => r.text()));
    for (const [id, dataUrl] of Object.entries(bundle.images)) await putImage(id, await dataUrlToBlob(dataUrl));
    saveKitchen(bundle.kitchen); setState(bundle.kitchen); dialog.close();
  });

  document.getElementById('reset-btn').addEventListener('click', async () => {
    if (!confirm('Delete your whole kitchen from this device? This cannot be undone.')) return;
    await resetAll();
    location.reload();
  });

  // Starter templates: begin from a prefilled kitchen instead of blank.
  const tmenu = document.getElementById('template-menu');
  if (tmenu) {
    tmenu.innerHTML = listTemplates().map((t) =>
      `<button class="menu-item template-choice" type="button" data-tpl="${t.id}"><strong>${t.name}</strong><span class="muted">${t.description}</span></button>`).join('');
    tmenu.querySelectorAll('[data-tpl]').forEach((b) => b.addEventListener('click', () => {
      if (getState().kitchen.walls.length && !confirm('Replace the current kitchen with this template?')) return;
      const t = getTemplate(b.getAttribute('data-tpl'));
      saveKitchen(t); setState(t); dialog.close();
    }));
  }
}

// Build a self-initializing inline viewer for the downloaded site: fetch viewer.js
// and search.js, strip ES module syntax, and shadow getImageUrl with a data-URL lookup.
async function buildEmbeddedViewer() {
  const [viewer, search] = await Promise.all([
    fetch('js/viewer.js').then((r) => r.text()),
    fetch('js/search.js').then((r) => r.text()),
  ]);
  const strip = (s) => s.replace(/^\s*import[^\n]*\n/gm, '').replace(/^\s*export\s+/gm, '').replace(/\bexport\s+function\b/g, 'function');
  return `
(function(){
  var data = JSON.parse(document.getElementById('kmdata').textContent);
  var IMAGES = data.images || {};
  function getImageUrl(id){ return Promise.resolve(IMAGES[id] || null); }
  var smart = {}; // downloaded offline site uses keyword search only; smart stays off
  var readahead = { isSupported: function(){ return false; }, speak: function(){}, cancel: function(){} };
  var recents = { add: function(l){ return l || []; }, pin: function(l){ return l; }, unpin: function(l){ return l; }, ordered: function(l){ return l || []; } };
  function formatResultSentence(){ return ''; }
  ${strip(search)}
  ${strip(viewer)}
  renderViewer(document.getElementById('app'), data);
})();`;
}

function safeName(s) { return String(s || 'kitchen').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kitchen'; }

function downloadText(text, filename, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
