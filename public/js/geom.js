// geom.js — PURE geometry helpers for hotspot boxes.
const MIN = 3; // minimum hotspot size in percent

export function rectToPercent(rect, container) {
  return {
    x: (rect.left / container.width) * 100,
    y: (rect.top / container.height) * 100,
    w: (rect.width / container.width) * 100,
    h: (rect.height / container.height) * 100,
  };
}

export function clampPercent(box) {
  const w = Math.max(MIN, Math.min(100, box.w));
  const h = Math.max(MIN, Math.min(100, box.h));
  const x = Math.max(0, Math.min(100 - w, box.x));
  const y = Math.max(0, Math.min(100 - h, box.y));
  return { x, y, w, h };
}
