import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importBundle } from '../public/js/model.js';
import { buildIndex, query } from '../public/js/search.js';

test('demo.json imports and is searchable', () => {
  const { kitchen, images } = importBundle(readFileSync('public/examples/demo.json', 'utf8'));
  assert.equal(kitchen.kitchen.walls.length, 2);
  assert.equal(Object.keys(images).length, 2);
  const hits = query(buildIndex(kitchen), 'toor');
  assert.equal(hits[0].cabinetName, 'Dal and grains');
});
