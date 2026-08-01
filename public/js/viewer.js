// viewer.js — BROWSER view mode: map, cabinet cards, search, restock.
import { getImageUrl } from './store.js';
import { buildIndex, query } from './search.js';
import * as smart from './smartsearch.js';
import * as readahead from './readahead.js';
import { formatResultSentence } from './speaktext.js';
import * as recents from './recents.js';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function renderViewer(root, state) {
  const k = state.kitchen;
  if (!k.walls.length) {
    root.innerHTML = `<section class="empty"><h1>${esc(k.name || 'My Kitchen')}</h1>
      <p class="lede">No walls yet. Tap <strong>Edit my kitchen</strong> to add your first wall photo, or open <strong>Data</strong> to load the example or a starter template.</p></section>`;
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
      <label class="smart-toggle"><input type="checkbox" id="smart-chk" /> <span>Smart search</span> <span class="muted">finds by meaning, downloads a small model once</span></label>
      <div id="smart-status" class="smart-status" role="status"></div>
      <div id="recents-chips" class="recents-chips"></div>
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
      card.innerHTML = `<h2 class="card-head"><span class="hot-badge">${esc(h.badge)}</span> ${esc(h.name || 'Cabinet')} <span class="muted">&middot; ${esc(wall.label)}</span></h2>
        <div class="card-body">
        ${h.lives && h.lives.length ? `<h3>What lives here</h3><ul>${h.lives.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${h.tips && h.tips.length ? `<h3>Tips</h3><ul>${h.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${h.cleanup ? `<p class="muted">${esc(h.cleanup)}</p>` : ''}
        </div>`;
      cardsEl.appendChild(card);
    }
  }

  // Focus mode: one cabinet at a time (accordion). data-focus set by app.js.
  const focusOn = () => document.documentElement.getAttribute('data-focus') === 'on';
  function openCard(hotspotId) {
    const el = document.getElementById('cab-' + hotspotId);
    if (!el) return;
    if (focusOn()) {
      root.querySelectorAll('#cards .card').forEach((o) => o.classList.add('collapsed'));
      el.classList.remove('collapsed');
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (focusOn()) {
    const cards = Array.from(root.querySelectorAll('#cards .card'));
    cards.forEach((c) => c.classList.add('collapsed'));
    cards.forEach((c) => {
      const head = c.querySelector('.card-head');
      head.addEventListener('click', () => {
        const wasCollapsed = c.classList.contains('collapsed');
        cards.forEach((o) => o.classList.add('collapsed'));
        if (wasCollapsed) c.classList.remove('collapsed');
      });
    });
  }

  root.querySelectorAll('.hot[data-open]').forEach((btn) => {
    btn.addEventListener('click', () => openCard(btn.getAttribute('data-open')));
  });

  const find = root.querySelector('#find');
  const results = root.querySelector('#results');
  const smartChk = root.querySelector('#smart-chk');
  const smartStatus = root.querySelector('#smart-status');
  const speakSupported = readahead.isSupported();
  let pendingSpeak = false;

  function renderList(rs) {
    results.innerHTML = rs.map((r) => `<li><a class="res-link" href="#cab-${esc(r.hotspotId)}" data-open="${esc(r.hotspotId)}" data-term="${esc(r.label)}">
      <span class="res-badge">${esc(r.badge)}</span> <strong>${esc(r.label)}</strong>
      <span class="muted">${esc(r.cabinetName)} &middot; ${esc(r.wallLabel)}</span></a>${speakSupported ? `<button class="res-speak" type="button" title="Read aloud" aria-label="Read aloud">&#128266;</button>` : ''}</li>`).join('');
    results.querySelectorAll('a[data-open]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      recordRecent(a.getAttribute('data-term'));
      openCard(a.getAttribute('data-open'));
    }));
    if (speakSupported) {
      results.querySelectorAll('.res-speak').forEach((b, i) => b.addEventListener('click', () => readahead.speak(formatResultSentence(rs[i]))));
    }
    if (pendingSpeak && rs.length && speakSupported) readahead.speak(formatResultSentence(rs[0]));
    pendingSpeak = false;
  }

  let smartOn = false;
  let smartReady = false;
  let debounce = null;

  async function runSmart(q) {
    try {
      const scored = await smart.semanticRank(index, q);
      renderList(smart.mergeHybrid(scored, query(index, q), 0.28));
    } catch (e) {
      renderList(query(index, q)); // fall back to keyword on any error
    }
  }

  find.addEventListener('input', () => {
    const q = find.value.trim();
    if (!q) { results.innerHTML = ''; return; }
    if (smartOn && smartReady) {
      clearTimeout(debounce);
      debounce = setTimeout(() => runSmart(q), 250);
    } else {
      renderList(query(index, q));
    }
  });
  find.addEventListener('keydown', (e) => { if (e.key === 'Enter') recordRecent(find.value); });

  // Smart search: opt-in, on-device semantic search using open weights.
  try { smartOn = localStorage.getItem('km_smart') === '1'; } catch (e) {}
  smartChk.checked = smartOn;
  async function enableSmart() {
    try {
      await smart.ensureModel((m) => { smartStatus.textContent = m; });
      smartStatus.textContent = 'Preparing your cabinets...';
      await smart.precompute(index.map((e) => e.label), (d, t) => {
        smartStatus.textContent = 'Preparing your cabinets (' + d + '/' + t + ')...';
      });
      smartReady = true;
      smartStatus.textContent = 'Smart search is on. Ask by meaning, like "stuff for making chai".';
      if (find.value.trim()) runSmart(find.value.trim());
    } catch (e) {
      smartStatus.textContent = 'Could not load the model. Using regular search.';
      smartOn = false; smartChk.checked = false;
      try { localStorage.setItem('km_smart', '0'); } catch (err) {}
    }
  }
  smartChk.addEventListener('change', () => {
    smartOn = smartChk.checked;
    try { localStorage.setItem('km_smart', smartOn ? '1' : '0'); } catch (e) {}
    if (smartOn) { enableSmart(); }
    else { smartReady = false; smartStatus.textContent = ''; if (find.value.trim()) renderList(query(index, find.value.trim())); }
  });
  if (smartOn) enableSmart();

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
      if (text) { pendingSpeak = true; find.value = text; find.dispatchEvent(new Event('input')); }
    };
  }

  // Recent and pinned searches (chips under the search box).
  const RKEY = 'kitchenmap.recents';
  const chips = root.querySelector('#recents-chips');
  function loadRecents() { try { return JSON.parse(localStorage.getItem(RKEY) || '[]'); } catch (e) { return []; } }
  function saveRecents(l) { try { localStorage.setItem(RKEY, JSON.stringify(l)); } catch (e) {} }
  function recordRecent(term) {
    const t = String(term || '').trim();
    if (t.length < 2) return;
    saveRecents(recents.add(loadRecents(), t, 6));
    renderRecents();
  }
  function renderRecents() {
    const l = recents.ordered(loadRecents());
    if (!l.length) { chips.innerHTML = ''; return; }
    chips.innerHTML = l.map((x) => `<span class="recents-chip${x.pinned ? ' pinned' : ''}"><button class="chip-term" type="button" data-term="${esc(x.term)}">${esc(x.term)}</button><button class="chip-pin" type="button" data-pin="${esc(x.term)}" title="${x.pinned ? 'Unpin' : 'Pin'}" aria-label="${x.pinned ? 'Unpin' : 'Pin'}">${x.pinned ? '&#9733;' : '&#9734;'}</button></span>`).join('');
    chips.querySelectorAll('.chip-term').forEach((b) => b.addEventListener('click', () => { find.value = b.getAttribute('data-term'); find.dispatchEvent(new Event('input')); find.focus(); }));
    chips.querySelectorAll('.chip-pin').forEach((b) => b.addEventListener('click', () => {
      const term = b.getAttribute('data-pin');
      const cur = loadRecents();
      const isPinned = cur.some((x) => x.term.toLowerCase() === term.toLowerCase() && x.pinned);
      saveRecents(isPinned ? recents.unpin(cur, term) : recents.pin(cur, term));
      renderRecents();
    }));
  }
  renderRecents();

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
