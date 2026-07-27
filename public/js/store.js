// store.js — BROWSER persistence. localStorage for annotations, IndexedDB for images.
import { createEmptyKitchen, migrate, validate } from './model.js';

const LS_KEY = 'kitchenmap.v1';
const DB_NAME = 'kitchenmap';
const DB_STORE = 'images';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(DB_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putImage(id, blob) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(blob, id);
    tx.oncomplete = () => resolve(id);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getImage(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const r = tx.objectStore(DB_STORE).get(id);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = () => reject(r.error);
  });
}

export async function getImageUrl(id) {
  const blob = await getImage(id);
  return blob ? URL.createObjectURL(blob) : null;
}

export function loadKitchen() {
  const raw = localStorage.getItem(LS_KEY);
  if (!raw) return createEmptyKitchen();
  try {
    const migrated = migrate(JSON.parse(raw));
    return validate(migrated).ok ? migrated : createEmptyKitchen();
  } catch (e) {
    return createEmptyKitchen();
  }
}

export function saveKitchen(kitchen) {
  localStorage.setItem(LS_KEY, JSON.stringify(kitchen));
}

export async function allImagesAsDataUrls(kitchen) {
  const out = {};
  const ids = [];
  for (const w of kitchen.kitchen.walls) if (w.imageId) ids.push(w.imageId);
  for (const id of ids) {
    const blob = await getImage(id);
    if (!blob) continue;
    out[id] = await blobToDataUrl(blob);
  }
  return out;
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function resetAll() {
  localStorage.removeItem(LS_KEY);
  localStorage.removeItem('kitchenmap.restock');
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
