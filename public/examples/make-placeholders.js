// make-placeholders.js
// Generates demo.json with two neutral placeholder "wall" images (SVG data URLs).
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
        { id: 'hs_4', badge: '4', name: 'Snacks', x: 54, y: 14, w: 34, h: 24, lives: ['Poha', 'Murmura', 'Biscuits'], tips: [], cleanup: '' },
        { id: 'hs_5', badge: '5', name: 'Chai corner', x: 54, y: 44, w: 34, h: 28, lives: ['Tea', 'Sugar', 'Cardamom', 'Ginger'], tips: ['Everything for a cup of chai in one place.'], cleanup: '' },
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
