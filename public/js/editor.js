// editor.js — BROWSER edit mode: upload photo, draw/move/resize/delete hotspots, annotate.
// Handlers always read live state via getState() so quiet field edits are never clobbered
// by a later structural change. Field edits persist silently (no DOM teardown mid-typing);
// only structural changes (add/remove/move/resize/wall) trigger a re-render.
import { addWall, addHotspot, updateHotspot, removeHotspot, removeWall } from './model.js';
import { putImage, getImageUrl } from './store.js';
import { rectToPercent, clampPercent } from './geom.js';
import { parseItems } from './bulkadd.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let _imgSeq = 0;
let pendingFocus = null; // hotspot id whose name field to focus after the next render

export async function renderEditor(root, getState, setState) {
  const state = getState();
  root.innerHTML = `
    <section class="hero"><h1>Edit: ${esc(state.kitchen.name || 'My Kitchen')}</h1>
      <p class="lede">Add a wall photo, then add a cabinet and write what lives inside.</p>
      <p class="drawing-hint">Tap "Add a cabinet" under a photo, then write what lives inside. You can also drag on the photo to draw a box.</p>
      <div class="edit-actions">
        <label class="btn">Add wall photo<input type="file" id="add-photo" accept="image/*" hidden /></label>
        <button class="btn" id="rename-kitchen">Rename kitchen</button>
      </div>
    </section>
    <div id="edit-walls"></div>`;

  root.querySelector('#rename-kitchen').addEventListener('click', () => {
    const name = prompt('Kitchen name', getState().kitchen.name || 'My Kitchen');
    if (name != null) { const s = JSON.parse(JSON.stringify(getState())); s.kitchen.name = name; setState(s); }
  });

  root.querySelector('#add-photo').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const ratio = await imageRatio(file);
    const imageId = 'img_' + (++_imgSeq) + '_' + file.size + '_' + file.lastModified;
    await putImage(imageId, file);
    const cur = getState();
    const { kitchen } = addWall(cur, { label: 'Wall ' + (cur.kitchen.walls.length + 1), imageId, ratio });
    setState(kitchen);
  });

  const wallsEl = root.querySelector('#edit-walls');
  for (const wall of state.kitchen.walls) {
    wallsEl.appendChild(await renderWallEditor(wall, getState, setState));
  }

  // After a render, focus the name field of a just-added cabinet so labeling is obvious.
  if (pendingFocus) {
    const el = root.querySelector('[data-hs="' + pendingFocus + '"] .f-name');
    pendingFocus = null;
    if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }
}

function imageRatio(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { resolve(img.naturalWidth >= img.naturalHeight ? '4 / 3' : '3 / 4'); URL.revokeObjectURL(url); };
    img.onerror = () => { resolve('4 / 3'); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

async function renderWallEditor(wall, getState, setState) {
  const box = document.createElement('div');
  box.className = 'editor-wall';
  const url = wall.imageId ? await getImageUrl(wall.imageId) : null;
  box.innerHTML = `
    <div class="wall-head"><input class="wall-label" value="${esc(wall.label)}" />
      <button class="btn danger del-wall">Delete wall</button></div>
    <div class="editor-frame" style="--ar:${esc(wall.ratio || '4 / 3')}">
      ${url ? `<img src="${url}" alt="${esc(wall.label)}" draggable="false" />` : ''}
    </div>
    <div class="wall-tools"><button class="btn add-cabinet" type="button">+ Add a cabinet</button>
      <button class="btn bulk-add-btn" type="button">Bulk add items</button>
      <span class="muted wall-tools-hint">or drag on the photo to draw a box</span></div>
    <div class="bulk-add-form" hidden>
      <textarea class="ba-text" rows="4" placeholder="Paste items, one per line"></textarea>
      <div class="ba-row">
        <select class="ba-target" aria-label="Add to cabinet"></select>
        <button class="btn ba-go" type="button">Add items</button>
        <button class="btn ba-cancel" type="button">Cancel</button>
      </div>
    </div>
    <div class="edit-panels"></div>`;

  const frame = box.querySelector('.editor-frame');
  const panels = box.querySelector('.edit-panels');

  box.querySelector('.add-cabinet').addEventListener('click', () => {
    const { kitchen, hotspot } = addHotspot(getState(), wall.id, { x: 35, y: 35, w: 30, h: 25 });
    pendingFocus = hotspot.id;
    setState(kitchen);
  });

  // Bulk add: paste a list and drop it into a cabinet (existing or a new one).
  const baForm = box.querySelector('.bulk-add-form');
  const baTarget = box.querySelector('.ba-target');
  box.querySelector('.bulk-add-btn').addEventListener('click', () => {
    const w = getState().kitchen.walls.find((x) => x.id === wall.id);
    const opts = (w ? w.hotspots : []).map((h) => `<option value="${esc(h.id)}">${esc(h.name || ('Cabinet ' + h.badge))}</option>`).join('');
    baTarget.innerHTML = opts + '<option value="__new__">+ New cabinet</option>';
    baForm.hidden = !baForm.hidden;
    if (!baForm.hidden) box.querySelector('.ba-text').focus();
  });
  box.querySelector('.ba-cancel').addEventListener('click', () => { baForm.hidden = true; });
  box.querySelector('.ba-go').addEventListener('click', () => {
    const items = parseItems(box.querySelector('.ba-text').value);
    if (!items.length) { baForm.hidden = true; return; }
    let s = getState();
    let targetId = baTarget.value;
    if (targetId === '__new__') {
      const r = addHotspot(s, wall.id, { x: 35, y: 35, w: 30, h: 25 });
      s = r.kitchen; targetId = r.hotspot.id;
    }
    const w = s.kitchen.walls.find((x) => x.id === wall.id);
    const hs = w && w.hotspots.find((h) => h.id === targetId);
    const existing = (hs && hs.lives) || [];
    const seen = new Set(existing.map((x) => String(typeof x === 'object' ? x.name : x).toLowerCase()));
    const merged = existing.slice();
    for (const it of items) { if (!seen.has(it.toLowerCase())) { merged.push(it); seen.add(it.toLowerCase()); } }
    setState(updateHotspot(s, wall.id, targetId, { lives: merged }));
  });

  // Wall label persists quietly so typing is not interrupted by a re-render.
  box.querySelector('.wall-label').addEventListener('change', (e) => {
    setState(updateWallLabel(getState(), wall.id, e.target.value), { silent: true });
  });
  box.querySelector('.del-wall').addEventListener('click', () => {
    if (confirm('Delete this wall and its cabinets?')) setState(removeWall(getState(), wall.id));
  });

  for (const h of wall.hotspots) frame.appendChild(hotspotEl(h, wall, getState, setState));
  for (const h of wall.hotspots) panels.appendChild(panelEl(h, wall, getState, setState));

  // Draw a new hotspot by dragging on the photo (works for mouse, touch, and pen).
  frame.addEventListener('pointerdown', (e) => {
    if (e.target !== frame && e.target.tagName !== 'IMG') return;
    if (e.button && e.button !== 0) return; // ignore right/middle click
    e.preventDefault(); // stop touch scroll, image drag, and long-press menu
    const rect = frame.getBoundingClientRect();
    const startX = e.clientX - rect.left, startY = e.clientY - rect.top;
    const ghost = document.createElement('div');
    ghost.className = 'edit-hot';
    ghost.style.left = startX + 'px'; ghost.style.top = startY + 'px'; ghost.style.width = '0px'; ghost.style.height = '0px';
    frame.appendChild(ghost);
    try { frame.setPointerCapture(e.pointerId); } catch (err) {}
    const move = (ev) => {
      const cx = Math.max(0, Math.min(rect.width, ev.clientX - rect.left));
      const cy = Math.max(0, Math.min(rect.height, ev.clientY - rect.top));
      const left = Math.min(startX, cx), top = Math.min(startY, cy);
      ghost.style.left = left + 'px'; ghost.style.top = top + 'px';
      ghost.style.width = Math.abs(cx - startX) + 'px'; ghost.style.height = Math.abs(cy - startY) + 'px';
    };
    const finish = (commit) => {
      frame.removeEventListener('pointermove', move);
      frame.removeEventListener('pointerup', up);
      frame.removeEventListener('pointercancel', cancel);
      const g = ghost.getBoundingClientRect();
      ghost.remove();
      if (!commit) return;
      if (g.width < 6 || g.height < 6) return; // treated as a tap, not a draw
      const pct = clampPercent(rectToPercent(
        { left: g.left - rect.left, top: g.top - rect.top, width: g.width, height: g.height },
        { width: rect.width, height: rect.height }));
      const { kitchen, hotspot } = addHotspot(getState(), wall.id, pct);
      pendingFocus = hotspot.id;
      setState(kitchen);
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    frame.addEventListener('pointermove', move);
    frame.addEventListener('pointerup', up);
    frame.addEventListener('pointercancel', cancel);
  });

  return box;
}

function hotspotEl(h, wall, getState, setState) {
  const el = document.createElement('div');
  el.className = 'edit-hot';
  el.style.left = h.x + '%'; el.style.top = h.y + '%'; el.style.width = h.w + '%'; el.style.height = h.h + '%';
  el.innerHTML = `<span class="badge">${esc(h.badge)}</span><span class="handle"></span>`;
  const frameRect = () => el.parentElement.getBoundingClientRect();

  el.addEventListener('pointerdown', (e) => {
    if (e.target.classList.contains('handle')) return;
    e.stopPropagation();
    const r = frameRect();
    const offX = e.clientX - (r.left + (h.x / 100) * r.width);
    const offY = e.clientY - (r.top + (h.y / 100) * r.height);
    el.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const nx = ((ev.clientX - offX - r.left) / r.width) * 100;
      const ny = ((ev.clientY - offY - r.top) / r.height) * 100;
      const c = clampPercent({ x: nx, y: ny, w: h.w, h: h.h });
      el.style.left = c.x + '%'; el.style.top = c.y + '%';
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up);
      const c = clampPercent({ x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: h.w, h: h.h });
      setState(updateHotspot(getState(), wall.id, h.id, { x: c.x, y: c.y }));
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
  });

  el.querySelector('.handle').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const r = frameRect();
    el.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const nw = ((ev.clientX - (r.left + (h.x / 100) * r.width)) / r.width) * 100;
      const nh = ((ev.clientY - (r.top + (h.y / 100) * r.height)) / r.height) * 100;
      const c = clampPercent({ x: h.x, y: h.y, w: nw, h: nh });
      el.style.width = c.w + '%'; el.style.height = c.h + '%';
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up);
      const c = clampPercent({ x: h.x, y: h.y, w: parseFloat(el.style.width), h: parseFloat(el.style.height) });
      setState(updateHotspot(getState(), wall.id, h.id, { w: c.w, h: c.h }));
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
  });

  return el;
}

function panelEl(h, wall, getState, setState) {
  const p = document.createElement('div');
  p.className = 'edit-panel';
  p.dataset.hs = h.id;
  p.innerHTML = `
    <strong>Cabinet ${esc(h.badge)}</strong>
    <label>Name<input class="f-name" value="${esc(h.name)}" placeholder="e.g. Spice cabinet" /></label>
    <label>What lives here (one per line)<textarea class="f-lives" rows="3">${esc((h.lives || []).join('\n'))}</textarea></label>
    <label>Tips (one per line)<textarea class="f-tips" rows="2">${esc((h.tips || []).join('\n'))}</textarea></label>
    <label>Cleanup note<input class="f-cleanup" value="${esc(h.cleanup)}" /></label>
    <button class="btn danger f-del">Delete cabinet ${esc(h.badge)}</button>`;
  // Field edits persist quietly (no re-render), reading live state so nothing is clobbered.
  const save = () => setState(updateHotspot(getState(), wall.id, h.id, {
    name: p.querySelector('.f-name').value,
    lives: splitLines(p.querySelector('.f-lives').value),
    tips: splitLines(p.querySelector('.f-tips').value),
    cleanup: p.querySelector('.f-cleanup').value,
  }), { silent: true });
  p.querySelectorAll('.f-name, .f-lives, .f-tips, .f-cleanup').forEach((el) => {
    el.addEventListener('change', save);
    el.addEventListener('input', save);
  });
  p.querySelector('.f-del').addEventListener('click', () => setState(removeHotspot(getState(), wall.id, h.id)));
  return p;
}

function splitLines(s) { return String(s).split('\n').map((x) => x.trim()).filter(Boolean); }

function updateWallLabel(state, wallId, label) {
  const s = JSON.parse(JSON.stringify(state));
  const w = s.kitchen.walls.find((x) => x.id === wallId);
  if (w) w.label = label;
  return s;
}
