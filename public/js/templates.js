// templates.js — PURE: starter kitchens so a new user does not begin blank.
// Each template is schema-valid (version 1) with imageId null (no photos yet).
function hs(badge, name, x, y, w, h, lives, tips) {
  return { id: 'tpl_hs_' + badge, badge: String(badge), name, x, y, w, h, lives: lives || [], tips: tips || [], cleanup: '' };
}
function wall(id, label, hotspots) {
  return { id: 'tpl_' + id, label, imageId: null, ratio: '4 / 3', hotspots };
}

const TEMPLATES = {
  'indian-kitchen': {
    name: 'Typical Indian kitchen',
    description: 'Masala, dals, flours, and a chai corner. A common starting layout.',
    build: () => ({
      version: 1,
      kitchen: {
        name: 'My Kitchen',
        walls: [
          wall('w1', 'Cooking wall', [
            hs(1, 'Masala dabba and daily spices', 8, 10, 36, 30,
              ['Turmeric', 'Red chili powder', 'Coriander powder', 'Cumin seeds', 'Mustard seeds', 'Garam masala', 'Salt', 'Hing'],
              ['Keep the everyday spices nearest the stove.']),
            hs(2, 'Oils and everyday', 52, 12, 34, 28, ['Cooking oil', 'Ghee', 'Vinegar'], []),
          ]),
          wall('w2', 'Pantry', [
            hs(3, 'Dals and grains', 8, 10, 38, 62,
              ['Toor dal', 'Moong dal', 'Masoor dal', 'Chana dal', 'Rajma', 'Rice', 'Atta', 'Besan'],
              ['Decant into airtight jars the day you buy them.']),
            hs(4, 'Snacks', 54, 12, 34, 22, ['Poha', 'Murmura', 'Sabudana', 'Biscuits'], []),
            hs(5, 'Chai corner', 54, 42, 34, 28, ['Tea', 'Sugar', 'Cardamom', 'Ginger'], ['Everything for a cup of chai in one place.']),
          ]),
        ],
        restock: [],
      },
    }),
  },
  'small-apartment': {
    name: 'Small apartment kitchen',
    description: 'A compact two-cabinet setup for a starter or studio kitchen.',
    build: () => ({
      version: 1,
      kitchen: {
        name: 'My Kitchen',
        walls: [
          wall('w1', 'Main wall', [
            hs(1, 'Everyday food', 8, 10, 40, 34, ['Rice', 'Pasta', 'Oil', 'Salt', 'Spices'], []),
            hs(2, 'Dishes and mugs', 54, 10, 36, 34, ['Plates', 'Bowls', 'Glasses', 'Mugs'], []),
          ]),
          wall('w2', 'Under the sink', [
            hs(3, 'Cleaning', 12, 14, 66, 60, ['Dish soap', 'Sponges', 'Trash bags', 'Surface spray'], ['Cleaning only, keep away from food.']),
          ]),
        ],
        restock: [],
      },
    }),
  },
  'baking': {
    name: 'Baking-focused kitchen',
    description: 'For someone who bakes: flours, sugars, and tools grouped together.',
    build: () => ({
      version: 1,
      kitchen: {
        name: 'My Kitchen',
        walls: [
          wall('w1', 'Baking wall', [
            hs(1, 'Flours and dry', 8, 10, 40, 40, ['All purpose flour', 'Bread flour', 'Almond flour', 'Cocoa', 'Baking soda', 'Baking powder'], []),
            hs(2, 'Sugars and sweet', 54, 10, 34, 34, ['White sugar', 'Brown sugar', 'Powdered sugar', 'Honey', 'Vanilla'], []),
            hs(3, 'Tools', 8, 56, 40, 34, ['Measuring cups', 'Whisk', 'Rolling pin', 'Baking trays', 'Parchment'], []),
          ]),
        ],
        restock: [],
      },
    }),
  },
};

export function listTemplates() {
  return Object.keys(TEMPLATES).map((id) => ({ id, name: TEMPLATES[id].name, description: TEMPLATES[id].description }));
}

export function getTemplate(id) {
  const t = TEMPLATES[id];
  if (!t) throw new Error('unknown template: ' + id);
  return JSON.parse(JSON.stringify(t.build()));
}
