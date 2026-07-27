# Kitchen Map — Design Spec

Date: 2026-07-26
Status: Approved (design), pending spec review

## Summary

Kitchen Map is an open-source, local-first web tool that lets anyone photograph their kitchen walls, draw boxes over each cabinet, and annotate what lives where. The result is an interactive, searchable map of their own kitchen ("where does the turmeric live?") that they can use on any phone, share with family or a cook, back up as a file, or download as a self-contained website.

It generalizes a personal build (kitchen.swapniltamse.com) into a tool for everyone. The personal instance stays private; this is a fresh public repo.

### Problems it solves
1. Clutter and "I can't find things," especially for people with ADHD (object permanence: an item in a closed cabinet effectively vanishes).
2. Finding occasional or specialty groceries.
3. Onboarding anyone else who uses the kitchen (partner, cook, guest) without having to answer "where does this go?"

## Principles
- Local-first: photos and text never leave the browser. No backend, no accounts, no cost.
- Free and open source (MIT), forkable and self-hostable.
- Calm and ADHD-friendly by default: progressive disclosure, high-legibility font, focus mode, reduced-motion, no shame or streak mechanics.
- No build step for end users. Static files only.

## Non-goals (v1)
Multiple kitchens per browser, cloud sync, accounts, share links, real-time collaboration, printable shelf labels, translations. All are possible later; none are in v1.

## Architecture

Vanilla JavaScript single-page app. No framework, no bundler, no dependencies. Deployed as static files on Vercel at `kitchenmap.swapniltamse.com`. Repo `swapniltamse/kitchen-map`, MIT.

Rationale: a runtime app is required (each user builds their kitchen live in the browser), and vanilla keeps it dependency-free, instant to load, and the cleanest open-source artifact. A framework (React/Next) was considered and rejected as unnecessary weight and a build step.

### Storage model
- Annotations (kitchen structure, cabinet text, hotspot coordinates as percentages) live in `localStorage` as one JSON object under a versioned key.
- Photos live in `IndexedDB` as image blobs, referenced by `imageId`. localStorage is unsuitable for images (5 MB string cap).
- Coordinates are stored as percentages of image dimensions so hotspots scale on any screen.

### Export / import / download
- **Export**: one `.json` file with images inlined as base64 data URLs. A whole kitchen is a single portable file. Nothing touches a server.
- **Import**: reads that file back, rehydrating IndexedDB and localStorage.
- **Download my site**: generates a self-contained `index.html` (images inlined) the user can host anywhere or open offline. This is the same static-page shape as the original personal build.

## Components (isolated, each with one purpose)

- `store.js` — Persistence and portability. Load/save annotations (localStorage), store/fetch images (IndexedDB), export/import, schema version + migration. Pure logic where possible.
- `editor.js` — Build mode. Photo upload, draw/move/resize/delete hotspot boxes on a wall image, the per-cabinet edit panel.
- `viewer.js` — View mode. Render the interactive map, build the search index from cabinet contents, cabinet detail cards, restock list.
- `sitegen.js` — Produce the downloadable self-contained HTML from the current kitchen.
- `app.js` — Mode switching (edit/view), routing, ADHD-toolkit preferences.
- `index.html` + `styles.css` — Shell and shared styling, ported from the personal kitchen page.
- `examples/demo.json` + generated neutral placeholder wall images — powers "Load example." No real home photos.

## Data model

```json
{
  "version": 1,
  "kitchen": {
    "name": "My Kitchen",
    "walls": [
      {
        "id": "wall_1",
        "label": "Cooking wall",
        "imageId": "img_1",
        "ratio": "4 / 3",
        "hotspots": [
          {
            "id": "hs_1",
            "badge": "1",
            "name": "Upper cabinet",
            "x": 41, "y": 3, "w": 27, "h": 26,
            "lives": ["Everyday plates", "Bowls"],
            "tips": ["Stack by size"],
            "cleanup": "Wipe the shelf edge monthly."
          }
        ]
      }
    ],
    "restock": []
  }
}
```

- Badges auto-number in creation order; the user can override with a custom short label.
- `lives`, `tips` are arrays of short strings. `cleanup` is one optional line.
- Images are not in this object at rest (they live in IndexedDB by `imageId`); they are only inlined on export/download.

## Screens / flow

1. **Empty state / onboarding**: "Add your first wall photo" plus a "Load example" button.
2. **Edit mode**: add walls (upload), draw boxes on a wall, click a box to edit its details in a side panel, reorder/rename/delete walls and boxes.
3. **View mode** (what family/cook see): interactive map (tap a cabinet for its details), "where does it live?" search over all cabinet contents, cabinet detail cards, restock list, ADHD toolkit.
4. **Data menu**: Export, Import, Download my site, Load example, Reset.

## ADHD toolkit (ported)
Text size, high-legibility font (Atkinson Hyperlegible), dark mode, focus mode (one cabinet/section at a time), reduced-motion. Persisted in localStorage. Copy stays system-focused and shame-free.

## Testing
Pure logic modules get Node tests (no framework), matching the Vitamins app pattern:
- Search index build and query.
- Export round-trip (export then import yields identical state).
- Site generation output contains all walls, hotspots, inlined images.
- Coordinate math (percent <-> position).
- Schema migration from version N to N+1.

Drawing interactions (draw/move/resize) get manual verification with a documented checklist.

## Privacy
No network calls for user data. Photos stay in IndexedDB on the device. The public repo and demo ship only neutral placeholder images. A short privacy note appears in the UI and README: your kitchen never leaves your device unless you export it yourself.

## Deliverables
- Public MIT repo `swapniltamse/kitchen-map`.
- Live static app at `kitchenmap.swapniltamse.com` (Vercel + Route 53).
- README with what-it-is, privacy, self-host/fork instructions.
- Example kitchen.
- Node test suite for logic modules.

## Follow-on (not part of this build)
LinkedIn post in Swapnil's voice: turning a personal messy-kitchen problem into an open-source tool. Drafted via the linkedin-writer skill once the tool is live.
