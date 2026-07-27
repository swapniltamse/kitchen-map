// editor.js — BROWSER edit mode: upload photo, draw/move/resize/delete hotspots, annotate.
import { addWall, addHotspot, updateHotspot, removeHotspot, removeWall } from './model.js';
import { putImage, getImageUrl } from './store.js';
import { rectToPercent, clampPercent } from './geom.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let _imgSeq = 0;

export async function renderEditor(root, state, setState) {
  root.innerHTML = `
    <section class="hero"><h1>Edit: ${esc(state.kitchen.name || 'My Kitchen')}</h1>
      <p class="lede">Add a wall photo, then drag on it to draw a box over each cabinet.</p>
      <p class="drawing-hint">Draw a box on the photo, then fill in what lives in that cabinet below it.</p>
      <div class="edit-actions">
        <label class="btn">Add wall photo<input type="file" id="add-photo" accept="image/*" hidden /></label>
        <button class="btn" id="rename-kitchen">Rename kitchen</button>
      </div>
    </section>
    <div id="edit-walls"></div>`;

  root.querySelector('#rename-kitchen').addEventListener('click', () => {
    const name = prompt('Kitchen name', state.kitchen.name || 'My Kitchen');
    if (name != null) { const s = JSON.parse(JSON.stringify(state)); s.kitchen.name = name; setState(s); }
  });

  root.querySelector('#add-photo').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const ratio = await imageRatio(file);
    const imageId = 'img_' + (++_imgSeq) + '_' + file.size + '_' + file.lastModified;
    await putImage(imageId, file);
    const { kitchen } = addWall(state, { label: 'Wall ' + (state.kitchen.walls.length + 1), imageId, ratio });
    setState(kitchen);
  });

  const wallsEl = root.querySelector('#edit-walls');
  for (const wall of state.kitchen.walls) {
    wallsEl.appendChild(await renderWallEditor(wall, state, setState));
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

async function renderWallEditor(wall, state, setState) {
  const box = document.createElement('div');
  box.className = 'editor-wall';
  const url = wall.imageId ? await getImageUrl(wall.imageId) : null;
  box.innerHTML = `
    <div class="wall-head"><input class="wall-label" value="${esc(wall.label)}" />
      <button class="btn danger del-wall">Delete wall</button></div>
    <div class="editor-frame" style="--ar:${esc(wall.ratio || '4 / 3')}">
      ${url ? `<img src="${url}" alt="${esc(wall.label)}" draggable="false" />` : ''}
    </div>
    <div class="edit-panels"></div>`;

  const frame = box.querySelector('.editor-frame');
  const panels = box.querySelector('.edit-panels');

  box.querySelector('.wall-label').addEventListener('change', (e) => {
    setState(updateWallLabel(state, wall.id, e.target.value));
  });
  box.querySelector('.del-wall').addEventListener('click', () => {
    if (confirm('Delete this wall and its cabinets?')) setState(removeWall(state, wall.id));
  });

  for (const h of wall.hotspots) frame.appendChild(hotspotEl(h, wall, state, setState));
  for (const h of wall.hotspots) panels.appendChild(panelEl(h, wall, state, setState));

  // Draw a new hotspot by dragging on the photo
  frame.addEventListener('pointerdown', (e) => {
    if (e.target !== frame && e.target.tagName !== 'IMG') return;
    const rect = frame.getBoundingClientRect();
    const startX = e.clientX - rect.left, startY = e.clientY - rect.top;
    const ghost = document.createElement('div');
    ghost.className = 'edit-hot';
    frame.appendChild(ghost);
    frame.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const cx = Math.max(0, Math.min(rect.width, ev.clientX - rect.left));
      const cy = Math.max(0, Math.min(rect.height, ev.clientY - rect.top));
      const left = Math.min(startX, cx), top = Math.min(startY, cy);
      ghost.style.left = left + 'px'; ghost.style.top = top + 'px';
      ghost.style.width = Math.abs(cx - startX) + 'px'; ghost.style.height = Math.abs(cy - startY) + 'px';
    };
    const up = () => {
      frame.removeEventListener('pointermove', move);
      frame.removeEventListener('pointerup', up);
      const g = ghost.getBoundingClientRect();
      ghost.remove();
      if (g.width < 8 || g.height < 8) return;
      const pct = clampPercent(rectToPercent(
        { left: g.left - rect.left, top: g.top - rect.top, width: g.width, height: g.height },
        { width: rect.width, height: rect.height }));
      const { kitchen } = addHotspot(state, wall.id, pct);
      setState(kitchen);
    };
    frame.addEventListener('pointermove', move);
    frame.addEventListener('pointerup', up);
  });

  return box;
}

function hotspotEl(h, wall, state, setState) {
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
      setState(updateHotspot(state, wall.id, h.id, { x: c.x, y: c.y }));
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
      setState(updateHotspot(state, wall.id, h.id, { w: c.w, h: c.h }));
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
  });

  return el;
}

function panelEl(h, wall, state, setState) {
  const p = document.createElement('div');
  p.className = 'edit-panel';
  p.innerHTML = `
    <strong>Cabinet ${esc(h.badge)}</strong>
    <label>Name<input class="f-name" value="${esc(h.name)}" placeholder="e.g. Spice cabinet" /></label>
    <label>What lives here (one per line)<textarea class="f-lives" rows="3">${esc((h.lives || []).join('\n'))}</textarea></label>
    <label>Tips (one per line)<textarea class="f-tips" rows="2">${esc((h.tips || []).join('\n'))}</textarea></label>
    <label>Cleanup note<input class="f-cleanup" value="${esc(h.cleanup)}" /></label>
    <button class="btn danger f-del">Delete cabinet ${esc(h.badge)}</button>`;
  const save = () => setState(updateHotspot(state, wall.id, h.id, {
    name: p.querySelector('.f-name').value,
    lives: splitLines(p.querySelector('.f-lives').value),
    tips: splitLines(p.querySelector('.f-tips').value),
    cleanup: p.querySelector('.f-cleanup').value,
  }));
  p.querySelectorAll('.f-name, .f-lives, .f-tips, .f-cleanup').forEach((el) => el.addEventListener('change', save));
  p.querySelector('.f-del').addEventListener('click', () => setState(removeHotspot(state, wall.id, h.id)));
  return p;
}

function splitLines(s) { return String(s).split('\n').map((x) => x.trim()).filter(Boolean); }

function updateWallLabel(state, wallId, label) {
  const s = JSON.parse(JSON.stringify(state));
  const w = s.kitchen.walls.find((x) => x.id === wallId);
  if (w) w.label = label;
  return s;
}
