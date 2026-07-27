# Kitchen Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an open-source, local-first web tool where anyone photographs their kitchen walls, draws boxes over each cabinet, annotates what lives where, and gets an interactive searchable map they can use, back up, or download as a static site.

**Architecture:** Vanilla-JS static single-page app, no framework, no build step, no backend. Pure logic (model, geometry, search, site generation) lives in environment-agnostic ES modules with Node tests. Browser-only concerns (persistence via localStorage + IndexedDB, and the editor/viewer DOM) sit in thin modules on top. Deployed as static files on Vercel.

**Tech Stack:** HTML, CSS, vanilla ES modules, `node --test` for the logic suite, IndexedDB for image blobs, localStorage for annotations, Vercel static hosting.

---

## File Structure

- `public/index.html` — app shell, loads modules and fonts
- `public/styles.css` — all styling (ADHD toolkit, editor, viewer), ported from the personal kitchen page
- `public/js/model.js` — PURE: schema, kitchen CRUD, validate, migrate, export/import bundle
- `public/js/geom.js` — PURE: rect-to-percent and clamping math
- `public/js/search.js` — PURE: build the "where does it live?" index and query it
- `public/js/sitegen.js` — PURE: assemble a self-contained downloadable HTML string
- `public/js/store.js` — BROWSER: localStorage (annotations) + IndexedDB (image blobs) wrapper
- `public/js/viewer.js` — BROWSER: render the interactive map, cabinet cards, search UI, restock
- `public/js/editor.js` — BROWSER: photo upload, draw/move/resize/delete hotspots, edit panel
- `public/js/app.js` — BROWSER: mode switching, ADHD toolkit prefs, data menu wiring
- `public/examples/demo.json` — a neutral example kitchen (no real home photos)
- `public/examples/make-placeholders.js` — generates neutral placeholder wall images for the demo
- `tests/*.test.js` — Node tests for the pure modules
- `package.json`, `vercel.json`, `README.md`, `LICENSE`

**Locked API surface** (names used consistently across tasks):

`model.js`: `SCHEMA_VERSION`, `createEmptyKitchen(name)`, `nextBadge(kitchen)`, `addWall(kitchen, fields)`, `removeWall(kitchen, wallId)`, `addHotspot(kitchen, wallId, box)`, `updateHotspot(kitchen, wallId, hotspotId, patch)`, `removeHotspot(kitchen, wallId, hotspotId)`, `validate(kitchen)`, `migrate(data)`, `exportBundle(kitchen, images)`, `importBundle(jsonString)`.

`geom.js`: `rectToPercent(rect, container)`, `clampPercent(box)`.

`search.js`: `buildIndex(kitchen)`, `query(index, q)`.

`sitegen.js`: `generateSite(kitchen, imagesDataUrls, assets)`.

---

## Task 1: Scaffold project and test runner

**Files:**
- Create: `package.json`
- Create: `vercel.json`
- Create: `LICENSE`
- Create: `tests/smoke.test.js`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "kitchen-map",
  "version": "1.0.0",
  "private": false,
  "license": "MIT",
  "type": "module",
  "description": "Local-first, open-source tool to map your kitchen: photograph your walls, label your cabinets, find anything.",
  "scripts": {
    "test": "node --test"
  }
}
```

- [ ] **Step 2: Create `vercel.json`** (static, no build)

```json
{
  "buildCommand": null,
  "outputDirectory": "public",
  "cleanUrls": true
}
```

- [ ] **Step 3: Create `LICENSE`** (MIT, standard text, author "Swapnil Tamse", year 2026)

- [ ] **Step 4: Create `tests/smoke.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('test runner works', () => {
  assert.equal(1 + 1, 2);
});
```

- [ ] **Step 5: Run the suite**

Run: `npm test`
Expected: PASS, 1 test passing.

- [ ] **Step 6: Commit**

```bash
git add package.json vercel.json LICENSE tests/smoke.test.js
git commit -m "scaffold project and node test runner"
```

---

## Task 2: model.js — schema, createEmptyKitchen, validate

**Files:**
- Create: `public/js/model.js`
- Create: `tests/model.test.js`

- [ ] **Step 1: Write the failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMA_VERSION, createEmptyKitchen, validate } from '../public/js/model.js';

test('createEmptyKitchen returns a valid, versioned, empty kitchen', () => {
  const k = createEmptyKitchen('Test Kitchen');
  assert.equal(k.version, SCHEMA_VERSION);
  assert.equal(k.kitchen.name, 'Test Kitchen');
  assert.deepEqual(k.kitchen.walls, []);
  assert.deepEqual(k.kitchen.restock, []);
  assert.equal(validate(k).ok, true);
});

test('validate rejects a malformed kitchen', () => {
  assert.equal(validate({}).ok, false);
  assert.equal(validate({ version: 1, kitchen: { name: 'x' } }).ok, false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/model.test.js`
Expected: FAIL, cannot find module `model.js`.

- [ ] **Step 3: Write minimal implementation**

```js
// public/js/model.js
export const SCHEMA_VERSION = 1;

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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/model.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/js/model.js tests/model.test.js
git commit -m "model: schema, createEmptyKitchen, validate"
```

---

## Task 3: model.js — walls, hotspots, badge auto-numbering

**Files:**
- Modify: `public/js/model.js`
- Modify: `tests/model.test.js`

- [ ] **Step 1: Add failing tests**

```js
import { addWall, addHotspot, updateHotspot, removeHotspot, removeWall, nextBadge } from '../public/js/model.js';

test('addWall appends a wall with an id and empty hotspots', () => {
  let k = createEmptyKitchen();
  const { kitchen, wall } = addWall(k, { label: 'Cooking wall', imageId: 'img_1', ratio: '4 / 3' });
  assert.equal(kitchen.kitchen.walls.length, 1);
  assert.equal(wall.label, 'Cooking wall');
  assert.equal(wall.imageId, 'img_1');
  assert.ok(wall.id);
  assert.deepEqual(wall.hotspots, []);
});

test('addHotspot auto-numbers badges across the whole kitchen', () => {
  let k = createEmptyKitchen();
  ({ kitchen: k } = addWall(k, { label: 'A', imageId: 'i1', ratio: '4 / 3' }));
  const wallId = k.kitchen.walls[0].id;
  let r1 = addHotspot(k, wallId, { x: 10, y: 10, w: 20, h: 20 });
  let r2 = addHotspot(r1.kitchen, wallId, { x: 40, y: 40, w: 20, h: 20 });
  assert.equal(r1.hotspot.badge, '1');
  assert.equal(r2.hotspot.badge, '2');
  assert.equal(r2.kitchen.kitchen.walls[0].hotspots.length, 2);
});

test('updateHotspot patches fields, removeHotspot deletes', () => {
  let k = createEmptyKitchen();
  ({ kitchen: k } = addWall(k, { label: 'A', imageId: 'i1', ratio: '4 / 3' }));
  const wallId = k.kitchen.walls[0].id;
  let { kitchen: k2, hotspot } = addHotspot(k, wallId, { x: 1, y: 2, w: 3, h: 4 });
  k2 = updateHotspot(k2, wallId, hotspot.id, { name: 'Pantry', lives: ['rice'], tips: ['label it'], cleanup: 'wipe' });
  const hs = k2.kitchen.walls[0].hotspots[0];
  assert.equal(hs.name, 'Pantry');
  assert.deepEqual(hs.lives, ['rice']);
  k2 = removeHotspot(k2, wallId, hotspot.id);
  assert.equal(k2.kitchen.walls[0].hotspots.length, 0);
});

test('removeWall deletes the wall', () => {
  let k = createEmptyKitchen();
  ({ kitchen: k } = addWall(k, { label: 'A', imageId: 'i1', ratio: '4 / 3' }));
  const wallId = k.kitchen.walls[0].id;
  k = removeWall(k, wallId);
  assert.equal(k.kitchen.walls.length, 0);
});
```

- [ ] **Step 2: Run to verify fail**

Run: `node --test tests/model.test.js`
Expected: FAIL, functions not exported.

- [ ] **Step 3: Implement**

Append to `public/js/model.js`:

```js
let _seq = 0;
function uid(prefix) {
  _seq += 1;
  return prefix + '_' + _seq + '_' + Math.abs(hashString(prefix + _seq)).toString(36);
}
// Deterministic small hash so ids are stable-ish without Date/Math.random in pure logic.
function hashString(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; }
  return h;
}

function clone(k) { return JSON.parse(JSON.stringify(k)); }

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
```

- [ ] **Step 4: Run to verify pass**

Run: `node --test tests/model.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/js/model.js tests/model.test.js
git commit -m "model: walls, hotspots, badge auto-numbering"
```

---

## Task 4: model.js — migrate

**Files:**
- Modify: `public/js/model.js`
- Modify: `tests/model.test.js`

- [ ] **Step 1: Failing test**

```js
import { migrate } from '../public/js/model.js';

test('migrate leaves current-version data unchanged and stamps missing version', () => {
  const current = createEmptyKitchen('K');
  assert.deepEqual(migrate(current), current);
  const legacy = { kitchen: { name: 'Old', walls: [], restock: [] } };
  const migrated = migrate(legacy);
  assert.equal(migrated.version, SCHEMA_VERSION);
  assert.equal(migrated.kitchen.name, 'Old');
});
```

- [ ] **Step 2: Run to verify fail**

Run: `node --test tests/model.test.js`
Expected: FAIL, `migrate` not exported.

- [ ] **Step 3: Implement** (append to `model.js`)

```js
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
```

- [ ] **Step 4: Run to verify pass**

Run: `node --test tests/model.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/js/model.js tests/model.test.js
git commit -m "model: schema migration"
```

---

## Task 5: model.js — export / import bundle round-trip

**Files:**
- Modify: `public/js/model.js`
- Modify: `tests/model.test.js`

- [ ] **Step 1: Failing test**

```js
import { exportBundle, importBundle } from '../public/js/model.js';

test('exportBundle then importBundle round-trips kitchen and images', () => {
  let k = createEmptyKitchen('Round Trip');
  ({ kitchen: k } = addWall(k, { label: 'A', imageId: 'img_1', ratio: '4 / 3' }));
  const images = { img_1: 'data:image/jpeg;base64,AAAA' };
  const json = exportBundle(k, images);
  assert.equal(typeof json, 'string');
  const { kitchen, images: outImages } = importBundle(json);
  assert.deepEqual(kitchen, k);
  assert.deepEqual(outImages, images);
});

test('importBundle throws on invalid json', () => {
  assert.throws(() => importBundle('{ not json'));
});

test('importBundle migrates old data', () => {
  const legacy = JSON.stringify({ kitchen: { name: 'Old', walls: [], restock: [] }, images: {} });
  const { kitchen } = importBundle(legacy);
  assert.equal(kitchen.version, SCHEMA_VERSION);
});
```

- [ ] **Step 2: Run to verify fail**

Run: `node --test tests/model.test.js`
Expected: FAIL, functions not exported.

- [ ] **Step 3: Implement** (append to `model.js`)

```js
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
```

- [ ] **Step 4: Run to verify pass**

Run: `node --test tests/model.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/js/model.js tests/model.test.js
git commit -m "model: export/import bundle round-trip"
```

---

## Task 6: geom.js — rect-to-percent and clamping

**Files:**
- Create: `public/js/geom.js`
- Create: `tests/geom.test.js`

- [ ] **Step 1: Failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rectToPercent, clampPercent } from '../public/js/geom.js';

test('rectToPercent converts a pixel rect to percentages of the container', () => {
  const box = rectToPercent({ left: 50, top: 25, width: 100, height: 50 }, { width: 200, height: 100 });
  assert.deepEqual(box, { x: 25, y: 25, w: 50, h: 50 });
});

test('clampPercent keeps a box inside 0..100 and enforces a min size', () => {
  assert.deepEqual(clampPercent({ x: -5, y: 0, w: 10, h: 10 }), { x: 0, y: 0, w: 10, h: 10 });
  const big = clampPercent({ x: 95, y: 95, w: 20, h: 20 });
  assert.ok(big.x + big.w <= 100 && big.y + big.h <= 100);
  const tiny = clampPercent({ x: 0, y: 0, w: 0.1, h: 0.1 });
  assert.ok(tiny.w >= 3 && tiny.h >= 3);
});
```

- [ ] **Step 2: Run to verify fail**

Run: `node --test tests/geom.test.js`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

```js
// public/js/geom.js
const MIN = 3; // minimum hotspot size in percent

export function rectToPercent(rect, container) {
  return {
    x: (rect.left / container.width) * 100,
    y: (rect.top / container.height) * 100,
    w: (rect.width / container.width) * 100,
    h: (rect.height / container.height) * 100,
  };
}

export function clampPercent(box) {
  let w = Math.max(MIN, Math.min(100, box.w));
  let h = Math.max(MIN, Math.min(100, box.h));
  let x = Math.max(0, Math.min(100 - w, box.x));
  let y = Math.max(0, Math.min(100 - h, box.y));
  return { x, y, w, h };
}
```

- [ ] **Step 4: Run to verify pass**

Run: `node --test tests/geom.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/js/geom.js tests/geom.test.js
git commit -m "geom: rect-to-percent and clamp"
```

---

## Task 7: search.js — build index and query

**Files:**
- Create: `public/js/search.js`
- Create: `tests/search.test.js`

- [ ] **Step 1: Failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex, query } from '../public/js/search.js';

const kitchen = {
  version: 1,
  kitchen: {
    name: 'K',
    walls: [
      { id: 'w1', label: 'Cooking wall', hotspots: [
        { id: 'h1', badge: '1', name: 'Spice cabinet', lives: ['Turmeric', 'Cumin'], tips: [], cleanup: '' },
      ]},
      { id: 'w2', label: 'Pantry', hotspots: [
        { id: 'h2', badge: '2', name: 'Dal shelf', lives: ['Toor dal'], tips: [], cleanup: '' },
      ]},
    ],
    restock: [],
  },
};

test('buildIndex creates entries for cabinet names and each lives item', () => {
  const idx = buildIndex(kitchen);
  const labels = idx.map((e) => e.label);
  assert.ok(labels.includes('Spice cabinet'));
  assert.ok(labels.includes('Turmeric'));
  assert.ok(labels.includes('Toor dal'));
});

test('query matches by substring, case-insensitive, and carries the cabinet location', () => {
  const idx = buildIndex(kitchen);
  const r = query(idx, 'turmeric');
  assert.equal(r.length, 1);
  assert.equal(r[0].wallLabel, 'Cooking wall');
  assert.equal(r[0].cabinetName, 'Spice cabinet');
  assert.equal(r[0].badge, '1');
  assert.equal(query(idx, '').length, 0);
});
```

- [ ] **Step 2: Run to verify fail**

Run: `node --test tests/search.test.js`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

```js
// public/js/search.js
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
```

- [ ] **Step 4: Run to verify pass**

Run: `node --test tests/search.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/js/search.js tests/search.test.js
git commit -m "search: build index and query"
```

---

## Task 8: sitegen.js — self-contained downloadable HTML

**Files:**
- Create: `public/js/sitegen.js`
- Create: `tests/sitegen.test.js`

- [ ] **Step 1: Failing test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSite } from '../public/js/sitegen.js';

const kitchen = {
  version: 1,
  kitchen: {
    name: 'Demo',
    walls: [{ id: 'w1', label: 'Cooking wall', imageId: 'img_1', ratio: '4 / 3',
      hotspots: [{ id: 'h1', badge: '1', name: 'Spice cabinet', x: 10, y: 10, w: 20, h: 20, lives: ['Turmeric'], tips: [], cleanup: '' }] }],
    restock: [],
  },
};
const images = { img_1: 'data:image/jpeg;base64,AAAA' };
const assets = { css: 'body{}', viewerJs: 'console.log("v")' };

test('generateSite embeds name, walls, hotspots, images, css, and viewer', () => {
  const html = generateSite(kitchen, images, assets);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('Demo'));
  assert.ok(html.includes('Cooking wall'));
  assert.ok(html.includes('Spice cabinet'));
  assert.ok(html.includes('data:image/jpeg;base64,AAAA'));
  assert.ok(html.includes('body{}'));
  assert.ok(html.includes('console.log("v")'));
  assert.ok(html.includes('noindex'));
});
```

- [ ] **Step 2: Run to verify fail**

Run: `node --test tests/sitegen.test.js`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

```js
// public/js/sitegen.js
// Produces a single self-contained HTML file that renders the kitchen in view-only
// mode. Data and images are inlined so the file works offline with no server.
export function generateSite(kitchen, imagesDataUrls, assets) {
  const payload = JSON.stringify({ kitchen, images: imagesDataUrls || {} }).replace(/</g, '\\u003c');
  const name = (kitchen.kitchen.name || 'My Kitchen');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="robots" content="noindex, nofollow" />
<title>${esc(name)}</title>
<style>${assets.css || ''}</style>
</head>
<body data-mode="view" data-embedded="1">
<div id="app"></div>
<script id="kmdata" type="application/json">${payload}</script>
<script>${assets.viewerJs || ''}</script>
</body>
</html>`;
}
```

- [ ] **Step 4: Run to verify pass**

Run: `node --test tests/sitegen.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/js/sitegen.js tests/sitegen.test.js
git commit -m "sitegen: self-contained downloadable html"
```

---

## Task 9: store.js — browser persistence (localStorage + IndexedDB)

Browser-only; verified manually in Task 15's checklist. Keep it a thin wrapper so all serialization stays in `model.js`.

**Files:**
- Create: `public/js/store.js`

- [ ] **Step 1: Implement**

```js
// public/js/store.js
import { createEmptyKitchen, migrate, validate } from './model.js';

const LS_KEY = 'kitchenmap.v1';
const DB_NAME = 'kitchenmap';
const DB_STORE = 'images';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(DB_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putImage(id, blob) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(blob, id);
    tx.oncomplete = () => resolve(id);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getImage(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const r = tx.objectStore(DB_STORE).get(id);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = () => reject(r.error);
  });
}

export async function getImageUrl(id) {
  const blob = await getImage(id);
  return blob ? URL.createObjectURL(blob) : null;
}

export function loadKitchen() {
  const raw = localStorage.getItem(LS_KEY);
  if (!raw) return createEmptyKitchen();
  try {
    const migrated = migrate(JSON.parse(raw));
    return validate(migrated).ok ? migrated : createEmptyKitchen();
  } catch (e) {
    return createEmptyKitchen();
  }
}

export function saveKitchen(kitchen) {
  localStorage.setItem(LS_KEY, JSON.stringify(kitchen));
}

export async function allImagesAsDataUrls(kitchen) {
  const out = {};
  const ids = [];
  for (const w of kitchen.kitchen.walls) if (w.imageId) ids.push(w.imageId);
  for (const id of ids) {
    const blob = await getImage(id);
    if (!blob) continue;
    out[id] = await blobToDataUrl(blob);
  }
  return out;
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function resetAll() {
  localStorage.removeItem(LS_KEY);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
```

- [ ] **Step 2: Syntax check**

Run: `node --check public/js/store.js`
Expected: no output (valid syntax).

- [ ] **Step 3: Commit**

```bash
git add public/js/store.js
git commit -m "store: localStorage + IndexedDB persistence wrapper"
```

---

## Task 10: index.html shell, styles.css, app.js (toolkit + mode switch)

**Files:**
- Create: `public/index.html`
- Create: `public/styles.css`
- Create: `public/js/app.js`

- [ ] **Step 1: Create `public/index.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Kitchen Map</title>
  <meta name="description" content="Map your kitchen: photograph your walls, label your cabinets, find anything. Private and local to your device." />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Newsreader:opsz,wght@6..72,400;6..72,500&family=Atkinson+Hyperlegible:wght@400;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body data-mode="view">
  <div class="topbar">
    <div class="brand">Kitchen <span>Map</span></div>
    <div class="topbar-actions">
      <button class="ctl" id="mode-btn">Edit my kitchen</button>
      <button class="ctl" id="data-btn">Data</button>
      <div class="ctl-group">
        <button class="ctl" id="text-smaller" title="Smaller text">A&minus;</button>
        <button class="ctl" id="text-bigger" title="Larger text">A+</button>
      </div>
      <button class="ctl" id="legible-btn" title="High-legibility font">Legible</button>
      <button class="ctl" id="theme-btn" title="Light/dark">Dark</button>
    </div>
  </div>
  <main id="app"></main>
  <dialog id="data-dialog">
    <form method="dialog" class="data-menu">
      <h3>Your kitchen</h3>
      <p class="muted">Everything stays on this device. These are your backups.</p>
      <button class="menu-item" id="export-btn" type="button">Export a backup file</button>
      <button class="menu-item" id="import-btn" type="button">Import a backup file</button>
      <button class="menu-item" id="download-btn" type="button">Download my kitchen as a website</button>
      <button class="menu-item" id="example-btn" type="button">Load the example kitchen</button>
      <button class="menu-item danger" id="reset-btn" type="button">Start over (delete everything)</button>
      <input type="file" id="import-file" accept="application/json" hidden />
      <button class="menu-close" value="close">Close</button>
    </form>
  </dialog>
  <script type="module" src="js/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Create `public/styles.css`**

Port the calm palette, topbar, ADHD toolkit, cards, zone/cabinet, map hotspot, and search styles from the personal kitchen page (`C:/Users/swapn/Code/kitchen/build.js` inline `<style>`). Add editor-specific styles. Include the CSS variables block, `html[data-theme="dark"]`, `html[data-reading="legible"]`, `@media (prefers-reduced-motion: reduce)`, and these additional editor rules:

```css
.editor-wall { position: relative; margin: 0 0 20px; }
.editor-frame { position: relative; width: 100%; aspect-ratio: var(--ar, 4 / 3); border: 1px solid var(--line-strong); border-radius: 12px; overflow: hidden; background: var(--paper-2); touch-action: none; }
.editor-frame img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.edit-hot { position: absolute; border: 2px solid var(--accent); background: rgba(124,106,60,.18); border-radius: 8px; cursor: move; }
.edit-hot .handle { position: absolute; right: -7px; bottom: -7px; width: 14px; height: 14px; background: var(--accent); border-radius: 50%; cursor: nwse-resize; }
.edit-hot .badge { position: absolute; top: 3px; left: 3px; font-family: var(--mono); font-size: 12px; color: #fff; background: var(--accent); border-radius: 6px; padding: 1px 6px; }
.edit-panel { border: 1px solid var(--line-strong); border-radius: 12px; padding: 16px; background: var(--paper-2); margin: 0 0 16px; }
.edit-panel label { display: block; font-family: var(--display); font-weight: 600; font-size: 13px; margin: 12px 0 4px; }
.edit-panel input, .edit-panel textarea { width: 100%; font: inherit; padding: 9px 11px; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--paper); color: var(--ink); }
.drawing-hint { font-size: 14px; color: var(--ink-faint); font-style: italic; margin: 6px 0 12px; }
```

- [ ] **Step 3: Create `public/js/app.js`** (toolkit prefs + mode switch + dialog wiring stubs that Task 11/12/14 fill)

```js
import { loadKitchen, saveKitchen } from './store.js';
import { renderViewer } from './viewer.js';
import { renderEditor } from './editor.js';
import { wireDataMenu } from './datamenu.js';

const app = document.getElementById('app');
let state = loadKitchen();

export function getState() { return state; }
export function setState(next) { state = next; saveKitchen(state); render(); }

function render() {
  const mode = document.body.getAttribute('data-mode');
  app.innerHTML = '';
  if (mode === 'edit') renderEditor(app, state, setState);
  else renderViewer(app, state);
}

// Prefs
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
legibleBtn.addEventListener('click', () => {
  const on = document.documentElement.getAttribute('data-reading') === 'legible';
  if (on) document.documentElement.removeAttribute('data-reading'); else document.documentElement.setAttribute('data-reading', 'legible');
  setPref('km_reading', on ? '' : 'legible');
});
const modeBtn = document.getElementById('mode-btn');
function updMode() {
  const editing = document.body.getAttribute('data-mode') === 'edit';
  modeBtn.textContent = editing ? 'Done editing' : 'Edit my kitchen';
}
modeBtn.addEventListener('click', () => {
  const editing = document.body.getAttribute('data-mode') === 'edit';
  document.body.setAttribute('data-mode', editing ? 'view' : 'edit');
  updMode(); render();
});
updMode();

wireDataMenu({ getState, setState });
render();
```

- [ ] **Step 4: Syntax check the modules created so far**

Run: `node --check public/js/app.js`
Expected: no output.

- [ ] **Step 5: Commit**

```bash
git add public/index.html public/styles.css public/js/app.js
git commit -m "app shell, styles, ADHD toolkit, mode switch"
```

---

## Task 11: viewer.js — map, cabinet cards, search, restock

**Files:**
- Create: `public/js/viewer.js`

- [ ] **Step 1: Implement**

```js
// public/js/viewer.js
import { getImageUrl } from './store.js';
import { buildIndex, query } from './search.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function renderViewer(root, state) {
  const k = state.kitchen;
  if (!k.walls.length) {
    root.innerHTML = `<section class="empty"><h1>${esc(k.name || 'My Kitchen')}</h1>
      <p class="lede">No walls yet. Tap <strong>Edit my kitchen</strong> to add your first wall photo, or open <strong>Data</strong> and load the example.</p></section>`;
    return;
  }
  const index = buildIndex(state);
  root.innerHTML = `
    <section class="hero"><h1>${esc(k.name || 'My Kitchen')}</h1>
      <p class="lede">Tap a cabinet on a wall, or search for anything.</p></section>
    <section class="finder">
      <h2>Where does it live?</h2>
      <input id="find" type="search" placeholder="Search an ingredient or tool..." aria-label="Search" />
      <ul id="results"></ul>
    </section>
    <div id="walls"></div>
    <section class="card"><h2>Restock list</h2>
      <div class="restock-add"><input id="restock-input" placeholder="Add something to buy" /><button id="restock-add-btn">Add</button></div>
      <ul id="restock-list"></ul>
    </section>
    <div id="cards"></div>`;

  // Walls with hotspots
  const wallsEl = root.querySelector('#walls');
  for (const wall of k.walls) {
    const fig = document.createElement('figure');
    fig.className = 'wall-tile';
    const url = wall.imageId ? await getImageUrl(wall.imageId) : null;
    fig.innerHTML = `<div class="wall-frame" style="--ar:${esc(wall.ratio || '4 / 3')}">
        ${url ? `<img class="wall-img" src="${url}" alt="${esc(wall.label)}" />` : ''}
        ${wall.hotspots.map((h) => `<button class="hot" data-open="${esc(h.id)}" style="left:${h.x}%;top:${h.y}%;width:${h.w}%;height:${h.h}%">
            <span class="hot-badge">${esc(h.badge)}</span><span class="hot-name">${esc(h.name || 'Cabinet')}</span></button>`).join('')}
      </div><figcaption>${esc(wall.label)}</figcaption>`;
    wallsEl.appendChild(fig);
  }

  // Cabinet detail cards
  const cardsEl = root.querySelector('#cards');
  for (const wall of k.walls) {
    for (const h of wall.hotspots) {
      const card = document.createElement('section');
      card.className = 'card cabinet';
      card.id = 'cab-' + h.id;
      card.innerHTML = `<h2><span class="hot-badge">${esc(h.badge)}</span> ${esc(h.name || 'Cabinet')} <span class="muted">&middot; ${esc(wall.label)}</span></h2>
        ${h.lives && h.lives.length ? `<h3>What lives here</h3><ul>${h.lives.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${h.tips && h.tips.length ? `<h3>Tips</h3><ul>${h.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${h.cleanup ? `<p class="muted">${esc(h.cleanup)}</p>` : ''}`;
      cardsEl.appendChild(card);
    }
  }

  // Hotspot click -> scroll to card
  root.querySelectorAll('.hot[data-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const el = document.getElementById('cab-' + btn.getAttribute('data-open'));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Search
  const find = root.querySelector('#find');
  const results = root.querySelector('#results');
  find.addEventListener('input', () => {
    const rs = query(index, find.value);
    results.innerHTML = rs.map((r) => `<li><a href="#cab-${esc(r.hotspotId)}" data-open="${esc(r.hotspotId)}">
      <span class="res-badge">${esc(r.badge)}</span> <strong>${esc(r.label)}</strong>
      <span class="muted">${esc(r.cabinetName)} &middot; ${esc(r.wallLabel)}</span></a></li>`).join('');
    results.querySelectorAll('a[data-open]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const el = document.getElementById('cab-' + a.getAttribute('data-open'));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  });

  // Restock (persisted separately in localStorage)
  renderRestock(root);
}

function renderRestock(root) {
  const KEY = 'kitchenmap.restock';
  const list = root.querySelector('#restock-list');
  const input = root.querySelector('#restock-input');
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const save = (a) => localStorage.setItem(KEY, JSON.stringify(a));
  const draw = () => {
    const a = load();
    list.innerHTML = a.length ? a.map((n, i) => `<li><span>${esc(n)}</span><button data-i="${i}">Got it</button></li>`).join('')
      : '<li class="muted">Nothing to restock.</li>';
    list.querySelectorAll('button[data-i]').forEach((b) => b.addEventListener('click', () => {
      const a2 = load(); a2.splice(Number(b.getAttribute('data-i')), 1); save(a2); draw();
    }));
  };
  const add = () => { const v = input.value.trim(); if (!v) return; const a = load(); a.push(v); save(a); input.value = ''; draw(); };
  root.querySelector('#restock-add-btn').addEventListener('click', add);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  draw();
}
```

- [ ] **Step 2: Syntax check**

Run: `node --check public/js/viewer.js`
Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add public/js/viewer.js
git commit -m "viewer: map, cabinet cards, search, restock"
```

---

## Task 12: editor.js — upload, draw, move, resize, edit

**Files:**
- Create: `public/js/editor.js`

- [ ] **Step 1: Implement**

```js
// public/js/editor.js
import { addWall, addHotspot, updateHotspot, removeHotspot, removeWall } from './model.js';
import { putImage, getImageUrl, blobToDataUrl } from './store.js';
import { rectToPercent, clampPercent } from './geom.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let _imgSeq = 0;

export async function renderEditor(root, state, setState) {
  root.innerHTML = `
    <section class="hero"><h1>Edit: ${esc(state.kitchen.name || 'My Kitchen')}</h1>
      <p class="lede">Add a wall photo, then drag on it to draw a box over each cabinet.</p>
      <p class="drawing-hint">Tip: draw a box, then fill in what lives in that cabinet.</p>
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
    const imageId = 'img_' + (++_imgSeq) + '_' + file.size;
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
    img.onload = () => { resolve(img.naturalWidth >= img.naturalHeight ? '4 / 3' : '3 / 4'); URL.revokeObjectURL(img.src); };
    img.onerror = () => resolve('4 / 3');
    img.src = URL.createObjectURL(file);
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

  // Render existing hotspots
  for (const h of wall.hotspots) frame.appendChild(hotspotEl(h, wall, state, setState));
  for (const h of wall.hotspots) panels.appendChild(panelEl(h, wall, state, setState));

  // Draw a new hotspot by dragging on empty frame
  frame.addEventListener('pointerdown', (e) => {
    if (e.target !== frame && e.target.tagName !== 'IMG') return; // only when starting on the photo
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
    const up = (ev) => {
      frame.removeEventListener('pointermove', move);
      frame.removeEventListener('pointerup', up);
      const g = ghost.getBoundingClientRect();
      ghost.remove();
      if (g.width < 8 || g.height < 8) return; // ignore tiny accidental taps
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
  const frame = () => el.parentElement.getBoundingClientRect();

  // Move
  el.addEventListener('pointerdown', (e) => {
    if (e.target.classList.contains('handle')) return;
    e.stopPropagation();
    const r = frame();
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

  // Resize
  el.querySelector('.handle').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const r = frame();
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
    <label>What lives here (one per line)<textarea class="f-lives" rows="3">${esc((h.lives || []).join('\\n'))}</textarea></label>
    <label>Tips (one per line)<textarea class="f-tips" rows="2">${esc((h.tips || []).join('\\n'))}</textarea></label>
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
```

- [ ] **Step 2: Syntax check**

Run: `node --check public/js/editor.js`
Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add public/js/editor.js
git commit -m "editor: upload, draw, move, resize, annotate cabinets"
```

---

## Task 13: datamenu.js — export, import, download site, example, reset

**Files:**
- Create: `public/js/datamenu.js`

- [ ] **Step 1: Implement**

```js
// public/js/datamenu.js
import { exportBundle, importBundle } from './model.js';
import { allImagesAsDataUrls, dataUrlToBlob, putImage, saveKitchen, resetAll } from './store.js';
import { generateSite } from './sitegen.js';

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
}

// The embedded viewer for the downloaded site: fetch viewer.js + its imports and
// inline a self-initializing bundle that reads window kmdata and renders view mode.
async function buildEmbeddedViewer() {
  const [viewer, search] = await Promise.all([
    fetch('js/viewer.js').then((r) => r.text()),
    fetch('js/search.js').then((r) => r.text()),
  ]);
  // Strip ES import/export so it runs as one inline script; provide data-url image lookup.
  const strip = (s) => s.replace(/^\s*import[^\n]*\n/gm, '').replace(/export\s+/g, '');
  return `
(function(){
  const data = JSON.parse(document.getElementById('kmdata').textContent);
  const IMAGES = data.images || {};
  function getImageUrl(id){ return Promise.resolve(IMAGES[id] || null); }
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
```

Note: `viewer.js` imports `getImageUrl` from `store.js`; the embedded build shadows it with a data-URL version, so the downloaded file needs no IndexedDB. Verify in Task 15 that a downloaded file opens offline and shows images.

- [ ] **Step 2: Syntax check**

Run: `node --check public/js/datamenu.js`
Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add public/js/datamenu.js
git commit -m "data menu: export, import, download site, example, reset"
```

---

## Task 14: Example kitchen with neutral placeholder images

**Files:**
- Create: `public/examples/make-placeholders.js`
- Create: `public/examples/demo.json` (generated)

- [ ] **Step 1: Create the generator**

```js
// public/examples/make-placeholders.js
// Generates a demo.json with two neutral placeholder "wall" images (SVG data URLs).
// No real home photos. Run: node public/examples/make-placeholders.js
import { writeFileSync } from 'node:fs';

function wallSvg(title, boxes) {
  const rects = boxes.map((b) => `<rect x="${b.x}%" y="${b.y}%" width="${b.w}%" height="${b.h}%" fill="#e9e2d3" stroke="#c9bda3" stroke-width="4" rx="10"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#f3ecdd"/><text x="24" y="44" font-family="sans-serif" font-size="26" fill="#8a7f70">${title}</text>${rects}</svg>`;
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

const demo = {
  version: 1,
  kitchen: {
    name: 'Example Kitchen',
    walls: [
      { id: 'wall_1', label: 'Cooking wall', imageId: 'img_1', ratio: '4 / 3', hotspots: [
        { id: 'hs_1', badge: '1', name: 'Spice cabinet', x: 8, y: 10, w: 34, h: 30, lives: ['Turmeric', 'Cumin', 'Chili powder', 'Garam masala'], tips: ['Keep the everyday spices nearest the stove.'], cleanup: 'Wipe the shelf edge monthly.' },
        { id: 'hs_2', badge: '2', name: 'Oils and everyday', x: 52, y: 12, w: 34, h: 28, lives: ['Cooking oil', 'Salt', 'Ghee'], tips: [], cleanup: '' },
      ]},
      { id: 'wall_2', label: 'Pantry', imageId: 'img_2', ratio: '4 / 3', hotspots: [
        { id: 'hs_3', badge: '3', name: 'Dal and grains', x: 10, y: 12, w: 36, h: 60, lives: ['Toor dal', 'Moong dal', 'Rice', 'Atta'], tips: ['Decant into airtight jars the day you buy them.'], cleanup: 'Line shelves so spills lift out.' },
        { id: 'hs_4', badge: '4', name: 'Snacks', x: 54, y: 14, w: 34, h: 40, lives: ['Poha', 'Murmura', 'Biscuits'], tips: [], cleanup: '' },
      ]},
    ],
    restock: [],
  },
  images: {
    img_1: wallSvg('Cooking wall (example)', [{ x: 6, y: 8, w: 36, h: 34 }, { x: 50, y: 10, w: 38, h: 32 }]),
    img_2: wallSvg('Pantry (example)', [{ x: 8, y: 10, w: 40, h: 64 }, { x: 52, y: 12, w: 38, h: 44 }]),
  },
};

writeFileSync(new URL('./demo.json', import.meta.url), JSON.stringify(demo, null, 2));
console.log('wrote public/examples/demo.json');
```

- [ ] **Step 2: Generate demo.json**

Run: `node public/examples/make-placeholders.js`
Expected: "wrote public/examples/demo.json" and the file exists.

- [ ] **Step 3: Verify the demo imports cleanly (logic test)**

Add `tests/demo.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importBundle } from '../public/js/model.js';
import { buildIndex, query } from '../public/js/search.js';

test('demo.json imports and is searchable', () => {
  const { kitchen, images } = importBundle(readFileSync('public/examples/demo.json', 'utf8'));
  assert.equal(kitchen.kitchen.walls.length, 2);
  assert.ok(Object.keys(images).length === 2);
  const hits = query(buildIndex(kitchen), 'toor');
  assert.equal(hits[0].cabinetName, 'Dal and grains');
});
```

Run: `npm test`
Expected: PASS (all suites).

- [ ] **Step 4: Commit**

```bash
git add public/examples/make-placeholders.js public/examples/demo.json tests/demo.test.js
git commit -m "example kitchen with neutral placeholder images"
```

---

## Task 15: README, manual verification, deploy

**Files:**
- Create: `README.md`
- Create: `docs/MANUAL-CHECKS.md`

- [ ] **Step 1: Write `README.md`**

Cover: what it is (map your kitchen, find anything), a one-line privacy promise (everything stays on your device; nothing is uploaded), how to use (add wall photos, draw boxes, label, search), how to self-host (`npx serve public` or any static host), how to fork, MIT license, and a link to the live site. Keep the tone plain and human. No AI-tell phrasing, no em-dashes.

- [ ] **Step 2: Write `docs/MANUAL-CHECKS.md`** (the editor/viewer verification checklist)

```markdown
# Manual verification

Serve locally: `npx serve public` then open the URL.

- [ ] Empty state shows onboarding.
- [ ] Data > Load the example kitchen: two walls appear with labeled cabinets.
- [ ] Search "toor" returns the Dal cabinet and scrolls to its card.
- [ ] Tap a cabinet badge on a wall: scrolls to that cabinet's card.
- [ ] Edit my kitchen > Add wall photo: pick a photo, it appears.
- [ ] Drag on the photo: a box is created; a panel appears below.
- [ ] Type a name and lives items; switch to view mode; they show and are searchable.
- [ ] Drag a box to move it; drag the corner handle to resize; both persist after reload.
- [ ] Delete a cabinet and a wall; both persist after reload.
- [ ] Reload the page: kitchen and photos are still there (localStorage + IndexedDB).
- [ ] Data > Export: a .kitchen.json downloads. Data > Start over. Data > Import that file: kitchen returns with photos.
- [ ] Data > Download my kitchen as a website: open the downloaded .html with no server (double-click). Map, images, search all work offline.
- [ ] Text size, Legible font, Dark mode all work and persist.
- [ ] Reduced-motion OS setting disables smooth scroll/animation.
```

- [ ] **Step 3: Run through every box in MANUAL-CHECKS.md.** Fix anything that fails before deploying. Record the result.

- [ ] **Step 4: Push and create the public repo**

```bash
git add README.md docs/MANUAL-CHECKS.md
git commit -m "readme and manual verification checklist"
gh repo create swapniltamse/kitchen-map --public --source=. --remote=origin --push
```

- [ ] **Step 5: Deploy to Vercel and point DNS**

```bash
vercel deploy --prod --yes --name kitchen-map
vercel domains add kitchenmap.swapniltamse.com kitchen-map
```

Then add a Route 53 A record `kitchenmap.swapniltamse.com -> 76.76.21.21` in hosted zone `Z091538926Y1VJMUCHJCH` (same pattern as the other subdomains), and `vercel git connect` for auto-deploy.

- [ ] **Step 6: Verify live**

Run: `curl -sS -o /dev/null -w "%{http_code}\n" https://kitchenmap.swapniltamse.com/`
Expected: 200. Then load the example in a browser and confirm the map renders.

- [ ] **Step 7: Final commit if any fixes were made during verification**

```bash
git add -A && git commit -m "fixes from manual verification" && git push
```

---

## Self-Review Notes

- **Spec coverage:** local-first storage (Tasks 5, 9), visual editor (Task 12), search (Task 7), export/import (Tasks 5, 13), download static site (Tasks 8, 13), ADHD toolkit (Task 10), example without real photos (Task 14), MIT + public repo + deploy (Tasks 1, 15). All spec sections map to tasks.
- **Type consistency:** `exportBundle(kitchen, images)` / `importBundle(json)` used identically in Tasks 5 and 13. `generateSite(kitchen, imagesDataUrls, assets)` used identically in Tasks 8 and 13. `rectToPercent`/`clampPercent` defined in Task 6, used in Task 12. `buildIndex`/`query` defined in Task 7, used in Tasks 11 and 13.
- **Known follow-ups:** the downloaded-site viewer strips imports at download time (Task 13); Task 15 step verifies it opens offline. If stripping proves brittle later, replace with a dedicated `viewer.embed.js` that has no imports.
