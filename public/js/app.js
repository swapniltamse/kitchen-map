// app.js — glue: mode switch, ADHD toolkit prefs, data menu wiring.
import { loadKitchen, saveKitchen } from './store.js';
import { renderViewer } from './viewer.js';
import { renderEditor } from './editor.js';
import { wireDataMenu } from './datamenu.js';

const app = document.getElementById('app');
let state = loadKitchen();

export function getState() { return state; }
// opts.silent persists without re-rendering (used for field edits so typing is not interrupted).
export function setState(next, opts) {
  state = next;
  saveKitchen(state);
  if (!(opts && opts.silent)) render();
}

function render() {
  const mode = document.body.getAttribute('data-mode');
  app.innerHTML = '';
  if (mode === 'edit') renderEditor(app, getState, setState);
  else renderViewer(app, state);
}

function pref(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function setPref(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

let scale = parseFloat(pref('km_scale', '1')) || 1;
function applyScale() { document.documentElement.style.setProperty('--scale', scale); setPref('km_scale', String(scale)); }
applyScale();
if (pref('km_theme', '')) document.documentElement.setAttribute('data-theme', pref('km_theme', ''));
if (pref('km_reading', '') === 'legible') document.documentElement.setAttribute('data-reading', 'legible');

document.getElementById('text-bigger').addEventListener('click', () => { scale = Math.min(1.6, scale + 0.1); applyScale(); });
document.getElementById('text-smaller').addEventListener('click', () => { scale = Math.max(0.85, scale - 0.1); applyScale(); });

const themeBtn = document.getElementById('theme-btn');
function updTheme() { themeBtn.textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? 'Light' : 'Dark'; }
updTheme();
themeBtn.addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? '' : 'dark';
  if (next) document.documentElement.setAttribute('data-theme', next); else document.documentElement.removeAttribute('data-theme');
  setPref('km_theme', next); updTheme();
});

const legibleBtn = document.getElementById('legible-btn');
function updLegible() { legibleBtn.classList.toggle('on', document.documentElement.getAttribute('data-reading') === 'legible'); }
updLegible();
legibleBtn.addEventListener('click', () => {
  const on = document.documentElement.getAttribute('data-reading') === 'legible';
  if (on) document.documentElement.removeAttribute('data-reading'); else document.documentElement.setAttribute('data-reading', 'legible');
  setPref('km_reading', on ? '' : 'legible'); updLegible();
});

const modeBtn = document.getElementById('mode-btn');
function updMode() {
  const editing = document.body.getAttribute('data-mode') === 'edit';
  modeBtn.textContent = editing ? 'Done editing' : 'Edit my kitchen';
  modeBtn.classList.toggle('on', editing);
}
modeBtn.addEventListener('click', () => {
  const editing = document.body.getAttribute('data-mode') === 'edit';
  document.body.setAttribute('data-mode', editing ? 'view' : 'edit');
  updMode(); render();
});
updMode();

wireDataMenu({ getState, setState });
render();

// Installable, offline counter app.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
