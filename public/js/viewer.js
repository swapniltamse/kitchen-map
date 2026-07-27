// viewer.js — BROWSER view mode: map, cabinet cards, search, restock.
import { getImageUrl } from './store.js';
import { buildIndex, query } from './search.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function renderViewer(root, state) {
  const k = state.kitchen;
  if (!k.walls.length) {
    root.innerHTML = `<section class="empty"><h1>${esc(k.name || 'My Kitchen')}</h1>
      <p class="lede">No walls yet. Tap <strong>Edit my kitchen</strong> to add your first wall photo, or open <strong>Data</strong> and load the example.</p></section>`;
    return;
  }
  const index = buildIndex(state);
  root.innerHTML = `
    <section class="hero"><h1>${esc(k.name || 'My Kitchen')}</h1>
      <p class="lede">Tap a cabinet on a wall, or search for anything.</p></section>
    <section class="finder">
      <h2>Where does it live?</h2>
      <div class="finder-input">
        <input id="find" type="search" placeholder="Search an ingredient or tool..." aria-label="Search" autocomplete="off" autofocus />
        <button id="mic-btn" type="button" class="mic-btn" title="Search by voice" aria-label="Search by voice" hidden>&#127908;</button>
      </div>
      <ul id="results"></ul>
    </section>
    <div id="walls"></div>
    <section class="card"><h2>Restock list</h2>
      <div class="restock-add"><input id="restock-input" placeholder="Add something to buy" aria-label="Add to restock" /><button id="restock-add-btn">Add</button></div>
      <ul id="restock-list"></ul>
    </section>
    <div id="cards"></div>`;

  const wallsEl = root.querySelector('#walls');
  for (const wall of k.walls) {
    const fig = document.createElement('figure');
    fig.className = 'wall-tile';
    const url = wall.imageId ? await getImageUrl(wall.imageId) : null;
    fig.innerHTML = `<div class="wall-frame" style="--ar:${esc(wall.ratio || '4 / 3')}">
        ${url ? `<img class="wall-img" src="${url}" alt="${esc(wall.label)}" />` : ''}
        ${wall.hotspots.map((h) => `<button class="hot" data-open="${esc(h.id)}" style="left:${h.x}%;top:${h.y}%;width:${h.w}%;height:${h.h}%">
            <span class="hot-badge">${esc(h.badge)}</span><span class="hot-name">${esc(h.name || 'Cabinet')}</span></button>`).join('')}
      </div><figcaption>${esc(wall.label)}</figcaption>`;
    wallsEl.appendChild(fig);
  }

  const cardsEl = root.querySelector('#cards');
  for (const wall of k.walls) {
    for (const h of wall.hotspots) {
      const card = document.createElement('section');
      card.className = 'card cabinet';
      card.id = 'cab-' + h.id;
      card.innerHTML = `<h2><span class="hot-badge">${esc(h.badge)}</span> ${esc(h.name || 'Cabinet')} <span class="muted">&middot; ${esc(wall.label)}</span></h2>
        ${h.lives && h.lives.length ? `<h3>What lives here</h3><ul>${h.lives.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${h.tips && h.tips.length ? `<h3>Tips</h3><ul>${h.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${h.cleanup ? `<p class="muted">${esc(h.cleanup)}</p>` : ''}`;
      cardsEl.appendChild(card);
    }
  }

  root.querySelectorAll('.hot[data-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const el = document.getElementById('cab-' + btn.getAttribute('data-open'));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  const find = root.querySelector('#find');
  const results = root.querySelector('#results');
  find.addEventListener('input', () => {
    const rs = query(index, find.value);
    results.innerHTML = rs.map((r) => `<li><a href="#cab-${esc(r.hotspotId)}" data-open="${esc(r.hotspotId)}">
      <span class="res-badge">${esc(r.badge)}</span> <strong>${esc(r.label)}</strong>
      <span class="muted">${esc(r.cabinetName)} &middot; ${esc(r.wallLabel)}</span></a></li>`).join('');
    results.querySelectorAll('a[data-open]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const el = document.getElementById('cab-' + a.getAttribute('data-open'));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  });

  // Ready to search the moment the page loads (for the counter phone).
  try { find.focus({ preventScroll: true }); } catch (e) { find.focus(); }

  // Voice search: tap the mic and say it, hands-free in a pinch.
  const micBtn = root.querySelector('#mic-btn');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (micBtn && SR) {
    micBtn.hidden = false;
    const rec = new SR();
    rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 1;
    let listening = false;
    micBtn.addEventListener('click', () => {
      if (listening) { try { rec.stop(); } catch (e) {} return; }
      try { rec.start(); } catch (e) {}
    });
    rec.onstart = () => { listening = true; micBtn.classList.add('listening'); };
    rec.onend = () => { listening = false; micBtn.classList.remove('listening'); };
    rec.onerror = () => { listening = false; micBtn.classList.remove('listening'); };
    rec.onresult = (e) => {
      let text = (e.results[0] && e.results[0][0] && e.results[0][0].transcript) || '';
      text = text.replace(/[.?!]+$/, '').trim();
      if (text) { find.value = text; find.dispatchEvent(new Event('input')); }
    };
  }

  renderRestock(root);
}

function renderRestock(root) {
  const KEY = 'kitchenmap.restock';
  const list = root.querySelector('#restock-list');
  const input = root.querySelector('#restock-input');
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const save = (a) => localStorage.setItem(KEY, JSON.stringify(a));
  const draw = () => {
    const a = load();
    list.innerHTML = a.length ? a.map((n, i) => `<li><span>${esc(n)}</span><button data-i="${i}">Got it</button></li>`).join('')
      : '<li class="muted">Nothing to restock.</li>';
    list.querySelectorAll('button[data-i]').forEach((b) => b.addEventListener('click', () => {
      const a2 = load(); a2.splice(Number(b.getAttribute('data-i')), 1); save(a2); draw();
    }));
  };
  const add = () => { const v = input.value.trim(); if (!v) return; const a = load(); a.push(v); save(a); input.value = ''; draw(); };
  root.querySelector('#restock-add-btn').addEventListener('click', add);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  draw();
}
