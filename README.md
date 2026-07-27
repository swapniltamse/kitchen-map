# Kitchen Map

Map your kitchen so anyone can find anything.

Photograph your kitchen walls, draw a box over each cabinet, and write what lives inside. You get a searchable map of your own kitchen: type "turmeric" and it tells you which cabinet, on which wall. Useful when you share a kitchen with family or a cook, and built to be calm and low-friction for ADHD brains, where a closed cabinet may as well be invisible.

Live: https://kitchenmap.swapniltamse.com

## Your kitchen stays yours

Everything lives in your own browser. Photos are stored on your device (IndexedDB), text and layout in localStorage. Nothing is uploaded, there are no accounts, and there is no server holding your home photos. Your backups are files you download and keep.

## What you can do

- Add wall photos and draw a labeled box over each cabinet.
- Write what lives in each cabinet, plus tips and a cleanup note.
- Search across everything: "where does it live?"
- Keep a restock list.
- Adjust text size, switch to a high-legibility font, dark mode, and it respects reduced-motion.
- Export a backup file, import it on another device, or download your whole kitchen as a single self-contained web page you can open offline.

## Run it yourself

It is plain static files, no build step.

```
npx serve public
```

Then open the URL it prints. Any static host works (Vercel, Netlify, GitHub Pages, or just opening the downloaded page).

## Develop

Logic (data model, search, export/import, site generation) is covered by tests:

```
npm test
```

The pure modules live in `public/js/model.js`, `geom.js`, `search.js`, and `sitegen.js`. Browser concerns (persistence, editor, viewer) sit on top in `store.js`, `editor.js`, `viewer.js`, and `datamenu.js`.

## License

MIT. Fork it, host it, make it yours.
