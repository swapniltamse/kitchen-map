// sitegen.js — PURE. Assemble a single self-contained HTML file that renders the
// kitchen in view-only mode. Data and images are inlined so it works offline.
export function generateSite(kitchen, imagesDataUrls, assets) {
  const payload = JSON.stringify({ kitchen, images: imagesDataUrls || {} }).replace(/</g, '\\u003c');
  const name = kitchen.kitchen.name || 'My Kitchen';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="robots" content="noindex, nofollow" />
<title>${esc(name)}</title>
<style>${assets.css || ''}</style>
</head>
<body data-mode="view" data-embedded="1">
<div id="app"></div>
<script id="kmdata" type="application/json">${payload}</script>
<script>${assets.viewerJs || ''}</script>
</body>
</html>`;
}
