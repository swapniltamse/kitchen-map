import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cosine, mergeHybrid } from '../public/js/smartsearch.js';

test('cosine of unit vectors is the dot product', () => {
  assert.equal(cosine(Float32Array.from([1, 0]), Float32Array.from([1, 0])), 1);
  assert.equal(cosine(Float32Array.from([1, 0]), Float32Array.from([0, 1])), 0);
  assert.ok(Math.abs(cosine(Float32Array.from([0.6, 0.8]), Float32Array.from([0.6, 0.8])) - 1) < 1e-6);
});

const E = (id, label) => ({ hotspotId: id, label, cabinetName: label, wallLabel: 'W', badge: '1' });

test('mergeHybrid drops weak semantic matches below the threshold', () => {
  const semantic = [
    { e: E('h1', 'Ghee'), score: 0.7 },
    { e: E('h2', 'Biscuits'), score: 0.1 },
  ];
  const out = mergeHybrid(semantic, [], 0.28);
  assert.equal(out.length, 1);
  assert.equal(out[0].label, 'Ghee');
});

test('mergeHybrid boosts entries that also matched a keyword to the top', () => {
  const semantic = [
    { e: E('h1', 'Ghee'), score: 0.5 },
    { e: E('h2', 'Cooking oil'), score: 0.55 },
  ];
  // "oil" keyword-matched Cooking oil; even with a slightly lower semantic score it should win.
  const keyword = [E('h2', 'Cooking oil')];
  const out = mergeHybrid(semantic, keyword, 0.28);
  assert.equal(out[0].label, 'Cooking oil');
});

test('mergeHybrid keeps a keyword match even if its semantic score is below threshold', () => {
  const semantic = [{ e: E('h9', 'Rai'), score: 0.05 }];
  const out = mergeHybrid(semantic, [E('h9', 'Rai')], 0.28);
  assert.equal(out.length, 1);
  assert.equal(out[0].label, 'Rai');
});
