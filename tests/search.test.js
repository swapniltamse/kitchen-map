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
