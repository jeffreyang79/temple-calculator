// All the spreadsheet formulas, as plain functions. No page code in here.

const MATERIALS = [
  { key: 'cot', label: 'CoT' },
  { key: 'stellar', label: 'Stellar' },
  { key: 'spirit', label: 'Spiritual E.' },
  { key: 'esub', label: 'E. Sublimation' },
  { key: 'core', label: 'Core of Origin Shard' },
  { key: 'aurora', label: 'Aurora Gem' },
  { key: 'spirtvein', label: 'Spirtvein' },
];

const CHEST_GROUPS = [
  { key: 'void', label: 'Void (CoT / Stellar)' },
  { key: 'sub', label: 'Sublimation' },
  { key: 'core', label: 'Core of Origin' },
];

function emptyMats() {
  const m = {};
  MATERIALS.forEach(x => { m[x.key] = 0; });
  return m;
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

// Running totals for each tier and level, built once from the per-level tables.
const CUM = (function () {
  const sv = [], st = [];
  let a = 0, b = 0;
  for (let t = 0; t < 6; t++) {
    sv.push([]); st.push([]);
    for (let i = 0; i < 100; i++) {
      a += GAME.spirtvein[t][i];
      b += GAME.stellar[t][i];
      sv[t].push(a); st[t].push(b);
    }
  }
  return { spirtvein: sv, stellar: st };
})();

function tierNum(name) {
  const t = GAME.tiers.find(x => x.name === name);
  return t ? t.num : 0;
}

// Total materials a hero has used to reach its tier and level.
function destinyCost(tierName, level) {
  const tn = tierNum(tierName);
  const lv = Math.round(num(level));
  if (!tn || lv < 1 || lv > 100) return { stellar: 0, spirtvein: 0, aurora: 0, cot: 0 };
  const t = tn - 1;
  let aurora = 0, cot = 0;
  for (let i = 0; i <= t; i++) { aurora += GAME.auroraPerTier[i]; cot += GAME.cotPerTier[i]; }
  return {
    stellar: CUM.stellar[t][lv - 1],
    spirtvein: CUM.spirtvein[t][lv - 1],
    aurora,
    cot,
  };
}

function voidImprintStellar(level) {
  const lv = Math.round(num(level));
  let s = 0;
  for (let i = 0; i < lv && i < GAME.voidImprintStellar.length; i++) s += GAME.voidImprintStellar[i];
  return s;
}

function treeCost(level) {
  return GAME.tree[num(level)] || [0, 0];
}

// What one hero has used, matching the Heroes tab rows 10-16.
function heroUses(h) {
  const d = destinyCost(h.tier, h.level);
  const tree = treeCost(h.tree);
  return {
    cot: d.cot + (h.name ? GAME.cotPerHero : 0),
    stellar: d.stellar + voidImprintStellar(h.void) + tree[0],
    spirit: tree[1],
    esub: num(h.sub) * GAME.sublimationPerLevel,
    core: num(h.core),
    aurora: d.aurora,
    spirtvein: d.spirtvein,
  };
}

// Heroes needed per tier for a temple level, highest tier first (Nirvana..Origin).
function tierCounts(temple) {
  const req = GAME.templeReq[temple];
  if (!req) return null;
  return GAME.tiers.map(t => ({ name: t.name, count: req[t.num - 1] }));
}

// Required materials for a temple level, matching Resources row 14.
function required(temple) {
  const req = GAME.templeReq[temple];
  if (!req) return null;
  const total = req.reduce((a, b) => a + b, 0);
  const r = emptyMats();
  for (let t = 0; t < 6; t++) {
    if (!req[t]) continue;
    const c = destinyCost(GAME.tiers.find(x => x.num === t + 1).name, 100);
    r.cot += req[t] * c.cot;
    r.stellar += req[t] * c.stellar;
    r.aurora += req[t] * c.aurora;
    r.spirtvein += req[t] * c.spirtvein;
  }
  const maxTree = treeCost(120);
  r.cot += total * GAME.cotPerHero;
  r.stellar += total * (voidImprintStellar(GAME.maxVoidImprint) + maxTree[0]);
  r.spirit = total * maxTree[1];
  r.esub = total * GAME.maxSublimation * GAME.sublimationPerLevel;
  r.core = total * GAME.defaultCoreShards;
  return r;
}

function chestTotal(list) {
  return (list || []).reduce((s, c) => s + num(c.per) * num(c.qty), 0);
}

// Everything the page shows, worked out from the saved state.
function compute(state) {
  const heroes = state.heroes.map(heroUses);
  const used = emptyMats();
  heroes.forEach(u => MATERIALS.forEach(m => { used[m.key] += u[m.key]; }));

  const chests = {
    void: chestTotal(state.chests.void),
    sub: chestTotal(state.chests.sub),
    core: chestTotal(state.chests.core),
  };
  const auroraFromShards = Math.floor(num(state.auroraShards) / GAME.auroraShardsPerGem);

  const own = emptyMats();
  MATERIALS.forEach(m => { own[m.key] = used[m.key] + num(state.bag[m.key]); });
  own.esub += chests.sub;
  own.core += chests.core;
  own.aurora += auroraFromShards;

  const req = required(state.temple);
  let need = null, combined = null;
  if (req) {
    need = emptyMats();
    MATERIALS.forEach(m => { need[m.key] = Math.max(0, req[m.key] - own[m.key]); });
    const both = need.cot + need.stellar;
    const spheresValue = num(state.spheres) * GAME.sphereValue;
    combined = {
      need: both,
      voidChests: chests.void,
      spheresValue,
      spheresNeeded: Math.max(0, Math.ceil((both - spheresValue - chests.void) / GAME.sphereValue)),
    };
  }

  return { heroes, used, own, req, need, combined, chests, auroraFromShards, tiers: tierCounts(state.temple) };
}

if (typeof module !== 'undefined') module.exports = { MATERIALS, CHEST_GROUPS, compute, heroUses, required };
