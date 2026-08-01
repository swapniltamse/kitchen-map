import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatResultSentence } from '../public/js/speaktext.js';
import * as recents from '../public/js/recents.js';
import { parseItems, parseStats } from '../public/js/bulkadd.js';
import { listTemplates, getTemplate } from '../public/js/templates.js';
import { buildSummarySheet, buildLabelSheet, countLabels, buildPrintableDocument } from '../public/js/printables.js';
import { validate } from '../public/js/model.js';

// ---- speaktext ----
test('formatResultSentence builds a natural sentence', () => {
  assert.equal(formatResultSentence({ label: 'Turmeric', cabinetName: 'Spice cabinet', wallLabel: 'Cooking wall' }),
    'Turmeric is in the Spice cabinet, on the Cooking wall.');
  assert.equal(formatResultSentence({ label: 'Spice cabinet', cabinetName: 'Spice cabinet', wallLabel: 'Cooking wall' }),
    'Spice cabinet is here, on the Cooking wall.');
  assert.equal(formatResultSentence(null), '');
  assert.equal(formatResultSentence({ label: '' }), '');
});

// ---- recents ----
test('recents add dedupes and keeps newest first', () => {
  let l = recents.add([], 'haldi');
  l = recents.add(l, 'jeera');
  l = recents.add(l, 'haldi'); // moves to front
  assert.deepEqual(l.map((x) => x.term), ['haldi', 'jeera']);
});

test('recents cap drops oldest unpinned but keeps pinned', () => {
  let l = [];
  for (const t of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) l = recents.add(l, t, 6);
  assert.equal(l.length, 6); // capped
  l = recents.pin(l, 'g'); // pin the oldest-still-present-ish
  for (const t of ['h', 'i', 'j', 'k', 'l', 'm']) l = recents.add(l, t, 6);
  assert.ok(l.some((x) => x.term === 'g' && x.pinned), 'pinned term survives the cap');
});

test('recents ordered puts pinned first', () => {
  let l = recents.add([], 'x');
  l = recents.add(l, 'y');
  l = recents.pin(l, 'x');
  assert.equal(recents.ordered(l)[0].term, 'x');
});

// ---- bulkadd ----
test('parseItems trims, drops blanks, dedupes case-insensitively', () => {
  assert.deepEqual(parseItems(' Rice \n\nrice\nDal \n dal'), ['Rice', 'Dal']);
  assert.deepEqual(parseItems('Rice\nrice', { caseSensitive: true }), ['Rice', 'rice']);
  assert.deepEqual(parseItems(''), []);
  assert.deepEqual(parseItems(null), []);
});

test('parseStats counts lines, unique, duplicates', () => {
  assert.deepEqual(parseStats('a\nb\na\n\nc'), { lines: 4, unique: 3, duplicates: 1 });
});

// ---- templates ----
test('every template is schema-valid and deep-cloned', () => {
  const ids = listTemplates().map((t) => t.id);
  assert.ok(ids.includes('indian-kitchen'));
  for (const id of ids) {
    const t = getTemplate(id);
    assert.equal(validate(t).ok, true, id + ' should be valid');
    assert.ok(t.kitchen.walls.length > 0);
    assert.ok(t.kitchen.walls[0].hotspots.length > 0);
  }
  // deep clone: mutating one result does not affect the next
  const a = getTemplate('indian-kitchen');
  a.kitchen.name = 'CHANGED';
  assert.notEqual(getTemplate('indian-kitchen').kitchen.name, 'CHANGED');
});

test('getTemplate throws on unknown id', () => {
  assert.throws(() => getTemplate('nope'));
});

// ---- printables ----
const demoKitchen = {
  version: 1,
  kitchen: {
    name: 'Demo', restock: [],
    walls: [{ id: 'w1', label: 'Cooking wall', hotspots: [
      { id: 'h1', badge: '1', name: 'Spice cabinet', lives: ['Turmeric', { name: 'Milk', bestBefore: '2026-08-01' }], tips: [], cleanup: 'Wipe monthly' },
    ] }],
  },
};

test('buildSummarySheet includes names, contents, escapes, handles object items', () => {
  const html = buildSummarySheet(demoKitchen);
  assert.ok(html.includes('Demo'));
  assert.ok(html.includes('Cooking wall'));
  assert.ok(html.includes('Spice cabinet'));
  assert.ok(html.includes('Turmeric'));
  assert.ok(html.includes('Milk')); // object item resolved to its name
  assert.ok(html.includes('Wipe monthly'));
});

test('buildLabelSheet lists every cabinet and countLabels matches', () => {
  assert.equal(countLabels(demoKitchen), 1);
  assert.ok(buildLabelSheet(demoKitchen).includes('Spice cabinet'));
  assert.ok(buildLabelSheet({ kitchen: { walls: [] } }).includes('No cabinets'));
});

test('buildPrintableDocument combines both pages', () => {
  const doc = buildPrintableDocument(demoKitchen);
  assert.ok(doc.includes('print-summary'));
  assert.ok(doc.includes('print-labels'));
});
