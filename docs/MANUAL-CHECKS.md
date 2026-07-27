# Manual verification

Automated coverage: `npm test` (logic) and a Playwright headless run confirmed the example loads, search works, edit mode renders, and state persists across reload with images intact and no console errors.

Serve locally: `npx serve public`, then open the URL.

- [ ] Empty state shows onboarding.
- [ ] Data > Load the example kitchen: two walls appear with labeled cabinets.
- [ ] Search "toor" returns the Dal cabinet and scrolls to its card.
- [ ] Tap a cabinet badge on a wall: scrolls to that cabinet's card.
- [ ] Edit my kitchen > Add wall photo: pick a photo, it appears.
- [ ] Drag on the photo: a box is created; a panel appears below.
- [ ] Type a name and lives items; switch to view mode; they show and are searchable.
- [ ] Drag a box to move it; drag the corner handle to resize; both persist after reload.
- [ ] Delete a cabinet and a wall; both persist after reload.
- [ ] Reload the page: kitchen and photos are still there.
- [ ] Data > Export downloads a .kitchen.json. Data > Start over. Data > Import that file: kitchen returns with photos.
- [ ] Data > Download my kitchen as a website: open the downloaded .html with no server. Map, images, search all work offline.
- [ ] Text size, Legible font, Dark mode all persist across reload.
- [ ] Reduced-motion OS setting disables smooth scroll and animation.
