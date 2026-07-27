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
