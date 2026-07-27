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
