// Page logic: inputs, rendering, saving, export/import, drag-to-reorder.

const STORE_KEY = 'templeCalc.v1';
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');

const ESUB_TYPES = ['Active Skill', 'Passive 1', 'Passive 2', 'Passive 3'];

function blankState() {
  const bag = {};
  MATERIALS.forEach(m => { bag[m.key] = ''; });
  return { temple: '', bag, esubParts: ['', '', '', ''], auroraShards: '', spheres: '', chests: { void: [], sub: [], core: [] }, heroes: [], customHeroes: [] };
}

function esubTotal() {
  return state.esubParts.reduce((s, v) => s + (Number(v) || 0), 0);
}

function cleanState(s) {
  const b = blankState();
  if (!s || typeof s !== 'object') return b;
  b.temple = GAME.templeReq[s.temple] ? Number(s.temple) : '';
  MATERIALS.forEach(m => { if (s.bag && s.bag[m.key] !== undefined) b.bag[m.key] = s.bag[m.key]; });
  if (Array.isArray(s.esubParts)) {
    b.esubParts = [0, 1, 2, 3].map(i => s.esubParts[i] ?? '');
  } else if (b.bag.esub !== '') {
    b.esubParts[0] = b.bag.esub; // older saves had one E. Sublimation total
  }
  b.bag.esub = b.esubParts.reduce((t, v) => t + (Number(v) || 0), 0);
  b.auroraShards = s.auroraShards ?? '';
  b.spheres = s.spheres ?? '';
  CHEST_GROUPS.forEach(g => {
    if (s.chests && Array.isArray(s.chests[g.key])) {
      b.chests[g.key] = s.chests[g.key].map(c => ({ name: String(c.name ?? ''), per: c.per ?? '', qty: c.qty ?? '' }));
    }
  });
  if (Array.isArray(s.heroes)) {
    b.heroes = s.heroes.map(h => ({
      id: newId(), name: String(h.name ?? ''), tier: String(h.tier ?? ''), level: h.level ?? '',
      tree: h.tree ?? '', sub: h.sub ?? '', void: h.void ?? '', core: h.core ?? '', open: false,
    }));
  }
  if (Array.isArray(s.customHeroes)) b.customHeroes = s.customHeroes.map(String).filter(Boolean);
  return b;
}

let idSeq = 0;
function newId() { return 'h' + (++idSeq) + Date.now().toString(36); }

function load() {
  try { return cleanState(JSON.parse(localStorage.getItem(STORE_KEY))); }
  catch (e) { return blankState(); }
}

let state = load();

function save() {
  const out = JSON.parse(JSON.stringify(state));
  out.heroes.forEach(h => { delete h.id; delete h.open; });
  try { localStorage.setItem(STORE_KEY, JSON.stringify(out)); } catch (e) { /* storage full or blocked */ }
  return out;
}

// Number fields accept commas; stored as plain numbers (or '' when empty).
function parseNum(v) {
  const s = String(v).replace(/[,\s]/g, '');
  if (s === '') return '';
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : '';
}
function showNum(v) { return v === '' || v === undefined ? '' : fmt(v); }

function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) {
    if (k === 'class') e.className = attrs[k];
    else if (k === 'text') e.textContent = attrs[k];
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
    else e.setAttribute(k, attrs[k]);
  }
  kids.flat().forEach(c => { if (c != null) e.append(c); });
  return e;
}

function numInput(value, onChange, placeholder) {
  const i = el('input', { class: 'num', inputmode: 'numeric', placeholder: placeholder || '0' });
  i.value = showNum(value);
  i.addEventListener('input', () => { onChange(parseNum(i.value)); update(); });
  i.addEventListener('blur', () => { i.value = showNum(parseNum(i.value)); });
  return i;
}

function selectInput(options, value, onChange, blankLabel) {
  const s = el('select');
  if (blankLabel !== undefined) s.append(el('option', { value: '', text: blankLabel }));
  options.forEach(o => s.append(el('option', { value: String(o), text: String(o) })));
  s.value = String(value);
  s.addEventListener('change', () => { onChange(s.value); update(); });
  return s;
}

function field(label, input, cls) {
  return el('label', { class: 'field' + (cls ? ' ' + cls : '') }, el('span', { class: 'lbl', text: label }), input);
}

/* ---------- static parts ---------- */

function buildTemple() {
  const s = $('temple');
  s.append(el('option', { value: '', text: 'Pick a level' }));
  Object.keys(GAME.templeReq).forEach(l => s.append(el('option', { value: l, text: 'Temple ' + l })));
  s.value = String(state.temple);
  s.addEventListener('change', () => { state.temple = s.value ? Number(s.value) : ''; update(); });
}

const outCells = {};
function buildMats() {
  const body = $('matsBody');
  MATERIALS.forEach(m => {
    const cells = {
      req: el('td', { 'data-label': 'Required' }), used: el('td', { 'data-label': 'Used' }),
      own: el('td', { 'data-label': 'Total own' }), need: el('td', { 'data-label': 'Still need' }),
    };
    outCells[m.key] = cells;
    let bagCell;
    if (m.key === 'esub') {
      // E. Sublimation is entered per skill type and added up.
      outCells.esubBag = el('td', { 'data-label': 'In bag' });
      bagCell = outCells.esubBag;
    } else {
      bagCell = el('td', { 'data-label': 'In bag' }, numInput(state.bag[m.key], v => { state.bag[m.key] = v; }));
    }
    body.append(el('tr', null,
      el('td', { class: 'mat-name', text: m.label }), cells.req, cells.used,
      bagCell, cells.own, cells.need));
    if (m.key === 'esub') {
      ESUB_TYPES.forEach((label, i) => {
        body.append(el('tr', { class: 'sub' },
          el('td', { class: 'mat-name', text: label }),
          el('td', { colspan: '2', class: 'empty' }),
          el('td', { 'data-label': 'In bag' }, numInput(state.esubParts[i], v => {
            state.esubParts[i] = v;
            state.bag.esub = esubTotal();
          })),
          el('td', { class: 'empty' }), el('td', { class: 'empty' })));
      });
    }
    if (m.key === 'aurora') {
      outCells.shards = el('td', { 'data-label': 'Converts to' });
      body.append(el('tr', { class: 'sub' },
        el('td', { class: 'mat-name', text: 'Aurora Gem Shards' }),
        el('td', { colspan: '2', class: 'sub-note', text: fmt(GAME.auroraShardsPerGem) + ' shards = 1 gem' }),
        el('td', { 'data-label': 'Shards in bag' }, numInput(state.auroraShards, v => { state.auroraShards = v; })),
        outCells.shards, el('td', { class: 'empty' })));
    }
  });
}

function buildSpheres() {
  const i = $('spheres');
  i.value = showNum(state.spheres);
  i.addEventListener('input', () => { state.spheres = parseNum(i.value); update(); });
  i.addEventListener('blur', () => { i.value = showNum(state.spheres); });
}

/* ---------- chests ---------- */

const chestTotals = [];
function renderChests() {
  const body = $('chestBody');
  body.replaceChildren();
  chestTotals.length = 0;
  CHEST_GROUPS.forEach(g => {
    const list = state.chests[g.key];
    const groupTotal = el('span', { class: 'muted' });
    chestTotals.push({ key: g.key, node: groupTotal });
    const wrap = el('div', { class: 'chest-group' }, el('h3', null, g.label + ' ', groupTotal));
    if (!list.length) wrap.append(el('div', { class: 'muted', text: 'No chests yet.' }));
    list.forEach((c, idx) => {
      const total = el('div', { class: 'total' });
      const name = el('input', { placeholder: 'Chest name', maxlength: '60' });
      name.value = c.name;
      name.addEventListener('input', () => { c.name = name.value; save(); });
      const row = el('div', { class: 'chest-row' },
        field('Chest name', name, 'name-cell'),
        field('Per chest', numInput(c.per, v => { c.per = v; })),
        field('Qty', numInput(c.qty, v => { c.qty = v; })),
        el('div', { class: 'total-cell' }, el('span', { class: 'lbl', text: 'Total' }), total),
        el('button', { class: 'btn btn-icon chest-remove', 'aria-label': 'Remove chest', text: '✕',
          onclick: () => { list.splice(idx, 1); renderChests(); update(); } }));
      row._total = total; row._chest = c;
      wrap.append(row);
    });
    wrap.append(el('button', { class: 'btn', text: '+ Add ' + g.label.split(' (')[0].toLowerCase() + ' chest',
      onclick: () => { list.push({ name: '', per: '', qty: '' }); renderChests(); update(); } }));
    body.append(wrap);
  });
}

function updateChestTotals(r) {
  document.querySelectorAll('.chest-row').forEach(row => {
    const c = row._chest;
    row._total.textContent = fmt((Number(c.per) || 0) * (Number(c.qty) || 0));
  });
  chestTotals.forEach(t => { t.node.textContent = r.chests[t.key] ? '· ' + fmt(r.chests[t.key]) : ''; });
}

/* ---------- heroes ---------- */

// Built-in heroes in release order, then names the player added, in the order added.
function heroNames() {
  return [...new Set([...GAME.heroes, ...state.customHeroes])];
}

function heroSummary(h) {
  const bits = [];
  if (h.tier) bits.push(h.tier + (h.level !== '' ? ' ' + h.level : ''));
  if (h.tree !== '') bits.push('Tree ' + h.tree);
  if (h.sub !== '') bits.push('Sublim ' + h.sub);
  if (h.void !== '') bits.push('Void ' + h.void);
  if (h.core !== '') bits.push('Core ' + h.core);
  return bits.join(' · ') || 'Not set up yet';
}

function usesText(u) {
  return 'Uses: CoT ' + fmt(u.cot) + ' · Stellar ' + fmt(u.stellar) + ' · Spiritual E. ' + fmt(u.spirit) +
    ' · E. Sub ' + fmt(u.esub) + ' · Core ' + fmt(u.core) + ' · Aurora ' + fmt(u.aurora) + ' · Spirtvein ' + fmt(u.spirtvein);
}

function range(from, to) { const a = []; for (let i = from; i >= to; i--) a.push(i); return a; }

function renderHeroes() {
  const list = $('heroList');
  list.replaceChildren();
  const names = heroNames();
  state.heroes.forEach((h, idx) => {
    const nameText = el('span', { class: 'name', text: h.name || '(no hero picked)' });
    const meta = el('span', { class: 'meta', text: heroSummary(h) });
    const uses = el('div', { class: 'hero-uses' });
    const main = el('div', { class: 'hero-main' });

    const summary = el('div', { class: 'hero-summary', onclick: e => {
      if (e.target.closest('button')) return;
      h.open = !h.open; renderHeroes(); update();
    } },
      el('div', null, nameText, el('br'), meta),
      el('button', { class: 'btn btn-icon', 'aria-label': 'Remove hero', text: '🗑',
        onclick: () => {
          if (!confirm('Remove ' + (h.name || 'this hero') + '?')) return;
          state.heroes.splice(idx, 1); renderHeroes(); update();
        } }));
    main.append(summary);

    if (h.open) {
      const refresh = () => { nameText.textContent = h.name || '(no hero picked)'; meta.textContent = heroSummary(h); };
      const nameOpts = h.name && !names.includes(h.name) ? [...names, h.name] : names;
      const tierSel = selectInput(GAME.tiers.map(t => t.name), h.tier, v => {
        const wasBlank = !h.tier;
        h.tier = v;
        if (v && wasBlank) {
          if (h.level === '') h.level = 100;
          if (h.tree === '') h.tree = 120;
          if (h.sub === '') h.sub = GAME.maxSublimation;
          if (h.void === '') h.void = GAME.maxVoidImprint;
          if (h.core === '') h.core = GAME.defaultCoreShards;
          renderHeroes();
        }
        refresh();
      }, '—');
      const level = numInput(h.level, v => { h.level = v === '' ? '' : Math.min(100, Math.max(1, Math.round(v))); refresh(); }, '1–100');
      level.addEventListener('blur', () => { level.value = h.level; });
      main.append(el('div', { class: 'hero-grid' },
        field('Hero', selectInput(nameOpts, h.name, v => { h.name = v; refresh(); }, '— choose —'), 'wide'),
        field('Destiny tier', tierSel),
        field('Level', level),
        field('Tree', selectInput(GAME.treeLevels, h.tree, v => { h.tree = v === '' ? '' : Number(v); refresh(); }, '—')),
        field('Sublim.', selectInput(range(GAME.maxSublimation, 0), h.sub, v => { h.sub = v === '' ? '' : Number(v); refresh(); }, '—')),
        field('Void', selectInput(range(GAME.maxVoidImprint, 0), h.void, v => { h.void = v === '' ? '' : Number(v); refresh(); }, '—')),
        field('Core shards', numInput(h.core, v => { h.core = v; refresh(); }))));
      main.append(uses);
    }

    const card = el('div', { class: 'hero', 'data-idx': String(idx) },
      el('span', { class: 'grip', title: 'Drag to reorder', 'aria-label': 'Drag to reorder', text: '⋮⋮' }), main);
    card._uses = uses; card._hero = h;
    list.append(card);
  });
  $('heroHint').hidden = state.heroes.length < 2;
}

function updateHeroUses(r) {
  document.querySelectorAll('#heroList .hero').forEach(card => {
    const i = state.heroes.indexOf(card._hero);
    if (i >= 0 && card._hero.open) card._uses.textContent = usesText(r.heroes[i]);
  });
}

// Drag to reorder with pointer events (works with mouse and touch).
function setupDrag() {
  const list = $('heroList');
  let card = null;
  list.addEventListener('pointerdown', e => {
    const grip = e.target.closest('.grip');
    if (!grip) return;
    card = grip.closest('.hero');
    card.classList.add('dragging');
    grip.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  list.addEventListener('pointermove', e => {
    if (!card) return;
    const others = [...list.querySelectorAll('.hero:not(.dragging)')];
    const after = others.find(o => { const b = o.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
    if (after) list.insertBefore(card, after); else list.append(card);
  });
  const end = () => {
    if (!card) return;
    card.classList.remove('dragging');
    card = null;
    state.heroes = [...list.querySelectorAll('.hero')].map(c => c._hero);
    renderHeroes();
    update();
  };
  list.addEventListener('pointerup', end);
  list.addEventListener('pointercancel', end);
}

function renderCustomNames() {
  const box = $('customNames');
  box.replaceChildren();
  if (!state.customHeroes.length) return;
  box.append(el('span', { class: 'muted', text: 'Your added names:' }));
  state.customHeroes.forEach((n, i) => {
    box.append(el('span', { class: 'chip' }, n,
      el('button', { class: 'chip-x', 'aria-label': 'Delete ' + n, text: '✕', onclick: () => {
        if (!confirm('Delete the name "' + n + '"? Heroes already using it keep it.')) return;
        state.customHeroes.splice(i, 1); renderCustomNames(); renderHeroes(); update();
      } })));
  });
}

function addCustomName() {
  const input = $('newNameInput');
  const n = input.value.trim();
  if (!n) { input.focus(); return; }
  if (heroNames().some(x => x.toLowerCase() === n.toLowerCase())) { alert('That hero is already in the list.'); return; }
  state.customHeroes.push(n);
  input.value = '';
  renderCustomNames(); renderHeroes(); update();
}

/* ---------- update outputs ---------- */

function setNeed(td, need) {
  if (need === null) { td.textContent = '—'; td.className = ''; return; }
  td.textContent = need > 0 ? fmt(need) : 'Done';
  td.className = need > 0 ? 'need' : 'done';
}

function update() {
  const r = compute(state);
  MATERIALS.forEach(m => {
    const c = outCells[m.key];
    c.req.textContent = r.req ? fmt(r.req[m.key]) : '—';
    c.used.textContent = fmt(r.used[m.key]);
    c.own.textContent = fmt(r.own[m.key]);
    setNeed(c.need, r.need ? r.need[m.key] : null);
  });
  outCells.shards.textContent = '+' + fmt(r.auroraFromShards) + ' gems';
  outCells.esubBag.textContent = fmt(esubTotal());

  const chips = $('tierChips');
  chips.replaceChildren();
  if (r.tiers) {
    let total = 0;
    r.tiers.forEach(t => { if (t.count) { total += t.count; chips.append(el('span', { class: 'chip' }, t.name + ' ', el('b', { text: String(t.count) }))); } });
    chips.append(el('span', { class: 'chip' }, el('b', { text: String(total) }), ' heroes needed'));
  } else {
    chips.append(el('span', { class: 'muted', text: 'Pick a target temple level to see what you need.' }));
  }

  $('cNeed').textContent = r.combined ? fmt(r.combined.need) : '—';
  $('cVoid').textContent = r.chests.void ? '−' + fmt(r.chests.void) : '0';
  const sp = $('cSpheres');
  const box = $('cSpheresBox');
  box.classList.remove('bad', 'good');
  if (r.combined) {
    sp.textContent = r.combined.spheresNeeded > 0 ? fmt(r.combined.spheresNeeded) : 'Done';
    box.classList.add(r.combined.spheresNeeded > 0 ? 'bad' : 'good');
  } else sp.textContent = '—';

  updateChestTotals(r);
  updateHeroUses(r);
  $('heroCount').textContent = $('heroCount2').textContent = state.heroes.length;
  save();
}

/* ---------- export / import ---------- */

function exportData() {
  const data = { app: 'idle-heroes-temple-calculator', version: 1, exported: new Date().toISOString(), ...save() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: 'temple-calculator-backup.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try { data = JSON.parse(reader.result); } catch (e) { alert("That file isn't a valid backup."); return; }
    if (!data || data.app !== 'idle-heroes-temple-calculator') { alert("That file isn't a Temple Calculator backup."); return; }
    if (!confirm('Replace everything on this page with the backup? Export first if you want to keep what you have now.')) return;
    state = cleanState(data);
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
    location.reload();
  };
  reader.readAsText(file);
}

// Clears only this app's saved data (other apps on the same site are untouched).
function startFresh() {
  const ok = confirm(
    'Warning: this will clear ALL data on this page.\n\n' +
    'Your temple level, bag amounts, chests, heroes and any hero names you added will be deleted. ' +
    "This can't be undone.\n\n" +
    'If you want to keep this data, press Cancel and use Export first.\n\n' +
    'Clear everything and start fresh?');
  if (!ok) return;
  localStorage.removeItem(STORE_KEY);
  location.reload();
}

/* ---------- start ---------- */

function init() {
  buildTemple();
  buildMats();
  buildSpheres();
  renderChests();
  renderHeroes();
  renderCustomNames();
  setupDrag();

  const panel = $('heroesPanel');
  $('toggleHeroes').addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('closeHeroes').addEventListener('click', () => { panel.hidden = true; window.scrollTo({ top: 0, behavior: 'smooth' }); });
  const addHero = () => {
    state.heroes.forEach(h => { h.open = false; });
    state.heroes.push({ id: newId(), name: '', tier: '', level: '', tree: '', sub: '', void: '', core: '', open: true });
    renderHeroes(); update();
    const cards = $('heroList').querySelectorAll('.hero');
    cards[cards.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  $('addHeroBtn').addEventListener('click', addHero);
  $('addHeroBtnBottom').addEventListener('click', addHero);
  $('newNameBtn').addEventListener('click', () => { const f = $('newNameForm'); f.hidden = !f.hidden; if (!f.hidden) $('newNameInput').focus(); });
  $('saveNameBtn').addEventListener('click', addCustomName);
  $('newNameInput').addEventListener('keydown', e => { if (e.key === 'Enter') addCustomName(); });

  const chestBtn = $('chestToggle');
  chestBtn.addEventListener('click', () => {
    const open = chestBtn.getAttribute('aria-expanded') !== 'true';
    chestBtn.setAttribute('aria-expanded', String(open));
    $('chestBody').hidden = !open;
  });
  if (CHEST_GROUPS.some(g => state.chests[g.key].length)) chestBtn.click();

  $('exportBtn').addEventListener('click', exportData);
  $('freshBtn').addEventListener('click', startFresh);
  $('importBtn').addEventListener('click', () => $('importFile').click());
  $('importFile').addEventListener('change', e => { if (e.target.files[0]) importData(e.target.files[0]); e.target.value = ''; });

  update();
}

init();
