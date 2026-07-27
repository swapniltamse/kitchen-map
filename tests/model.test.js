import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCHEMA_VERSION, createEmptyKitchen, validate,
  addWall, addHotspot, updateHotspot, removeHotspot, removeWall, nextBadge,
  migrate, exportBundle, importBundle,
} from '../public/js/model.js';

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
  const r1 = addHotspot(k, wallId, { x: 10, y: 10, w: 20, h: 20 });
  const r2 = addHotspot(r1.kitchen, wallId, { x: 40, y: 40, w: 20, h: 20 });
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

test('nextBadge counts across walls', () => {
  let k = createEmptyKitchen();
  ({ kitchen: k } = addWall(k, { label: 'A', imageId: 'i1', ratio: '4 / 3' }));
  assert.equal(nextBadge(k), '1');
});

test('migrate leaves current-version data unchanged and stamps missing version', () => {
  const current = createEmptyKitchen('K');
  assert.deepEqual(migrate(current), current);
  const legacy = { kitchen: { name: 'Old', walls: [], restock: [] } };
  const migrated = migrate(legacy);
  assert.equal(migrated.version, SCHEMA_VERSION);
  assert.equal(migrated.kitchen.name, 'Old');
});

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
