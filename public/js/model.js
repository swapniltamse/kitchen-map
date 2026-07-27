// model.js — PURE logic. No browser or Node APIs beyond JSON. Node-testable.
export const SCHEMA_VERSION = 1;

// Per-load base keeps ids unique across sessions so adding items after reloading
// a saved kitchen can never collide with existing ids.
let _seq = 0;
const _base = Date.now().toString(36);
function uid(prefix) {
  _seq += 1;
  return prefix + '_' + _base + '_' + _seq;
}

function clone(k) { return JSON.parse(JSON.stringify(k)); }

export function createEmptyKitchen(name = 'My Kitchen') {
  return { version: SCHEMA_VERSION, kitchen: { name, walls: [], restock: [] } };
}

export function validate(data) {
  const errors = [];
  if (!data || typeof data !== 'object') errors.push('not an object');
  else {
    if (typeof data.version !== 'number') errors.push('missing version');
    const k = data.kitchen;
    if (!k || typeof k !== 'object') errors.push('missing kitchen');
    else {
      if (typeof k.name !== 'string') errors.push('kitchen.name must be a string');
      if (!Array.isArray(k.walls)) errors.push('kitchen.walls must be an array');
      if (!Array.isArray(k.restock)) errors.push('kitchen.restock must be an array');
    }
  }
  return { ok: errors.length === 0, errors };
}

export function nextBadge(kitchen) {
  const count = kitchen.kitchen.walls.reduce((n, w) => n + w.hotspots.length, 0);
  return String(count + 1);
}

export function addWall(kitchen, { label, imageId, ratio }) {
  const k = clone(kitchen);
  const wall = { id: uid('wall'), label: label || 'Wall', imageId, ratio: ratio || '4 / 3', hotspots: [] };
  k.kitchen.walls.push(wall);
  return { kitchen: k, wall };
}

export function removeWall(kitchen, wallId) {
  const k = clone(kitchen);
  k.kitchen.walls = k.kitchen.walls.filter((w) => w.id !== wallId);
  return k;
}

export function addHotspot(kitchen, wallId, box) {
  const k = clone(kitchen);
  const wall = k.kitchen.walls.find((w) => w.id === wallId);
  if (!wall) throw new Error('wall not found: ' + wallId);
  const hotspot = {
    id: uid('hs'),
    badge: nextBadge(kitchen),
    name: '',
    x: box.x, y: box.y, w: box.w, h: box.h,
    lives: [], tips: [], cleanup: '',
  };
  wall.hotspots.push(hotspot);
  return { kitchen: k, hotspot };
}

export function updateHotspot(kitchen, wallId, hotspotId, patch) {
  const k = clone(kitchen);
  const wall = k.kitchen.walls.find((w) => w.id === wallId);
  if (!wall) throw new Error('wall not found: ' + wallId);
  const hs = wall.hotspots.find((h) => h.id === hotspotId);
  if (!hs) throw new Error('hotspot not found: ' + hotspotId);
  Object.assign(hs, patch);
  return k;
}

export function removeHotspot(kitchen, wallId, hotspotId) {
  const k = clone(kitchen);
  const wall = k.kitchen.walls.find((w) => w.id === wallId);
  if (!wall) throw new Error('wall not found: ' + wallId);
  wall.hotspots = wall.hotspots.filter((h) => h.id !== hotspotId);
  return k;
}

export function migrate(data) {
  const d = clone(data);
  if (typeof d.version !== 'number') d.version = SCHEMA_VERSION;
  if (!d.kitchen) d.kitchen = { name: 'My Kitchen', walls: [], restock: [] };
  if (!Array.isArray(d.kitchen.walls)) d.kitchen.walls = [];
  if (!Array.isArray(d.kitchen.restock)) d.kitchen.restock = [];
  // Future version bumps add step-wise transforms here.
  d.version = SCHEMA_VERSION;
  return d;
}

export function exportBundle(kitchen, images) {
  return JSON.stringify({ ...kitchen, images: images || {} }, null, 2);
}

export function importBundle(jsonString) {
  const parsed = JSON.parse(jsonString); // throws on invalid JSON
  const images = parsed.images || {};
  const data = { version: parsed.version, kitchen: parsed.kitchen };
  const kitchen = migrate(data);
  const v = validate(kitchen);
  if (!v.ok) throw new Error('invalid kitchen data: ' + v.errors.join(', '));
  return { kitchen, images };
}
