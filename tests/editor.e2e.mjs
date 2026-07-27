// Editor end-to-end regression test (browser). Guards the labeling flow that broke once:
// adding a photo, adding/labeling a cabinet, and having it persist and be searchable.
//
// Requires a local server and Playwright:
//   npx serve public -l 5056   (in another terminal)
//   npm run test:e2e
import { chromium } from 'playwright';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const URL = process.env.KM_URL || 'http://localhost:5056/';

// Make a small solid PNG to upload.
function makePng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 210; raw[o + 1] = 195; raw[o + 2] = 160; } }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    let c = ~0; for (let i = 0; i < body.length; i++) { c ^= body[i]; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & (-(c & 1))); }
    const crc = Buffer.alloc(4); crc.writeUInt32BE((~c) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const dir = mkdtempSync(join(tmpdir(), 'km-'));
const png = join(dir, 'wall.png');
writeFileSync(png, makePng(100, 100));

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1100, height: 1200 } });
const errs = [];
p.on('pageerror', (e) => errs.push('ERR ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') errs.push('CON ' + m.text()); });

function assert(name, cond) { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) process.exitCode = 1; }

await p.goto(URL, { waitUntil: 'networkidle' });
await p.evaluate(async () => { localStorage.clear(); if (window.indexedDB) indexedDB.deleteDatabase('kitchenmap'); });
await p.reload({ waitUntil: 'networkidle' });

await p.click('#mode-btn');
await p.setInputFiles('#add-photo', png);
await p.waitForSelector('.editor-frame img', { timeout: 5000 });

await p.click('.add-cabinet');
await p.waitForSelector('.edit-panel .f-name', { timeout: 3000 });
assert('name field auto-focuses after adding a cabinet', await p.evaluate(() => document.activeElement?.classList.contains('f-name')));

await p.locator('.edit-panel .f-name').click();
await p.keyboard.type('Spice cabinet');
await p.locator('.edit-panel .f-lives').click();
await p.keyboard.type('Turmeric\nCumin');
assert('focus stays in the field while typing (no mid-typing re-render)', await p.evaluate(() => document.activeElement?.classList.contains('f-lives')));

await p.locator('.edit-panel .f-cleanup').click();
await p.click('.add-cabinet');
await p.waitForTimeout(150);
assert('adding a second cabinet keeps the first (2 panels)', (await p.locator('.edit-panel').count()) === 2);

await p.click('#mode-btn');
await p.waitForSelector('.wall-tile .hot', { timeout: 3000 });
await p.fill('#find', 'turmeric');
await p.waitForTimeout(150);
assert('search finds the labeled item', (await p.locator('#results li').count()) >= 1);

await p.reload({ waitUntil: 'networkidle' });
await p.fill('#find', 'spice');
await p.waitForTimeout(150);
assert('labels persist across reload', (await p.locator('#results li').count()) >= 1);

assert('no console or page errors', errs.length === 0);
if (errs.length) console.log('  ' + errs.join('\n  '));

await b.close();
console.log(process.exitCode ? 'FAILED' : 'ALL PASS');
