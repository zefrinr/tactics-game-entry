// Tidebound Banner — turn-based tactics on a drowned causeway.
// Five lantern-keepers hold the flooded road against the storm's drowned
// host: initiative turn order, movement + range on a terrain grid, abilities
// with cooldowns, status effects, enemy AI, six campaign missions, a daily
// seed and skirmish. All art is canvas code; all sound is WebAudio synth.
// No assets, no network: static files only, keyboard + mouse.
'use strict';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const COLS = 12, ROWS = 9, TILE = 66, BX = 34, BY = 86;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const key = (x, y) => x + ',' + y;

// ---------- seeded random (daily seed / skirmish / shot staging) ----------
let seedState = 1234567;
function srand(s) { seedState = (s >>> 0) || 1; }
function rnd() { seedState = (seedState * 1664525 + 1013904223) >>> 0; return seedState / 4294967296; }
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }

// ---------- classes & enemies ----------
const CLASSES = {
  warden:    { name: 'Lantern Warden', glyph: 'W', hp: 36, move: 4, range: 1, atk: 9,  def: 3, spd: 7,  hit: 92, color: '#ffb454', cloak: '#8a4b1d',
               blurb: 'Melee anchor. Her lantern burns what it touches.',
               abilities: [
                 { id: 'flare', name: 'Flare Brand', cd: 3, range: 2, desc: 'Strike at range 2, set the target Burning (3 dmg/turn).' },
                 { id: 'bulwark', name: 'Bulwark Light', cd: 4, range: 0, desc: 'Shield self and adjacent allies for 8.' } ] },
  harpooner: { name: 'Harpooner', glyph: 'H', hp: 26, move: 4, range: 3, atk: 8,  def: 1, spd: 9,  hit: 88, color: '#7fd4c1', cloak: '#1d5c52',
               blurb: 'Long harpoon, longer patience. Pierces cover.',
               abilities: [
                 { id: 'pierce', name: 'Piercing Cast', cd: 3, range: 4, desc: 'Range 4 shot that ignores cover and defence.' },
                 { id: 'drag', name: 'Dragline', cd: 4, range: 3, desc: 'Damage and pull the target 2 tiles toward you.' } ] },
  tidecaller:{ name: 'Tidecaller', glyph: 'T', hp: 24, move: 4, range: 2, atk: 6,  def: 1, spd: 8,  hit: 90, color: '#6db7ff', cloak: '#1d3f6e',
               blurb: 'Reads the flood like a letter. Mends and shoves.',
               abilities: [
                 { id: 'mend', name: 'Mend', cd: 2, range: 3, desc: 'Heal an ally for 12.' },
                 { id: 'wave', name: 'Crosswave', cd: 4, range: 2, desc: 'Hit all enemies in a 3x3 wave, push them back.' } ] },
  netter:    { name: 'Netter', glyph: 'N', hp: 27, move: 5, range: 2, atk: 6,  def: 2, spd: 11, hit: 90, color: '#c3e88d', cloak: '#3d5c1d',
               blurb: 'Fast feet, faster knots. Nothing leaves her net.',
               abilities: [
                 { id: 'snare', name: 'Snare Net', cd: 3, range: 3, desc: 'Root a target: it cannot move next turn.' },
                 { id: 'volley', name: 'Hook Volley', cd: 4, range: 3, desc: 'Two quick throws at one target.' } ] },
  bellkeeper:{ name: 'Bellkeeper', glyph: 'B', hp: 28, move: 3, range: 2, atk: 7,  def: 2, spd: 6,  hit: 90, color: '#e8b4ff', cloak: '#4b2566',
               blurb: 'The drowned hate bells. She rings them anyway.',
               abilities: [
                 { id: 'toll', name: 'Deep Toll', cd: 4, range: 3, desc: 'Stun a target: it loses its next turn.' },
                 { id: 'chime', name: 'War Chime', cd: 3, range: 0, desc: 'Allies gain +3 attack until next round.' } ] },
};
const ENEMIES = {
  husk:    { name: 'Drowned Husk', glyph: 'h', hp: 20, move: 3, range: 1, atk: 7,  def: 1, spd: 5,  hit: 85, color: '#9db8a4', cloak: '#33473a' },
  skitter: { name: 'Skitter',      glyph: 's', hp: 14, move: 5, range: 1, atk: 6,  def: 0, spd: 12, hit: 88, color: '#b8c98d', cloak: '#46521f' },
  spitter: { name: 'Brine Spitter',glyph: 'p', hp: 16, move: 3, range: 3, atk: 6,  def: 0, spd: 7,  hit: 84, color: '#8fd0d8', cloak: '#1f4a52' },
  wraith:  { name: 'Gale Wraith',  glyph: 'w', hp: 18, move: 4, range: 2, atk: 8,  def: 0, spd: 10, hit: 90, color: '#cfe8ff', cloak: '#3a4a66' },
  brute:   { name: 'Hull Brute',   glyph: 'U', hp: 40, move: 2, range: 1, atk: 11, def: 3, spd: 4,  hit: 82, color: '#d8a48f', cloak: '#5c3320' },
  herald:  { name: 'The Storm Herald', glyph: '★', hp: 64, move: 3, range: 3, atk: 12, def: 3, spd: 8, hit: 90, color: '#ffe28a', cloak: '#24304f', boss: true },
};
const HERO_NAMES = { warden: 'Mara', harpooner: 'Ilya', tidecaller: 'Senn', netter: 'Pip', bellkeeper: 'Odile' };

// ---------- terrain ----------
// . causeway   b bridge   r reeds(cover)  s stone(+def)  w shallows(cost2)
// ~ deep water(blocks)  # wreck rock(blocks, blocks sight)  L lantern shrine
const TERRAIN = {
  '.': { name: 'Causeway', cost: 1 },
  'b': { name: 'Bridge planks', cost: 1 },
  'r': { name: 'Reeds', cost: 1, cover: 25, desc: '-25% to be hit' },
  's': { name: 'Old stone', cost: 1, def: 2, desc: '+2 defence' },
  'w': { name: 'Shallows', cost: 2, desc: 'slow going' },
  '~': { name: 'Deep water', cost: 99 },
  '#': { name: 'Wreck rock', cost: 99, blockSight: true },
  'L': { name: 'Lantern shrine', cost: 1, desc: 'heals neighbours' },
};

// ---------- missions ----------
const MISSIONS = [
  { name: 'First Light on the Causeway', objective: 'rout', brief: 'Husks crawl from the flood. Drive them back into it.',
    map: ['....rr......','..s....~~...','.rr..#..~~..','.....bb~~...','..L..bb..r..','.....bb~~...','.rr..#..~~..','..s....~~...','....rr......'],
    heroes: [[1,2],[1,4],[1,6],[2,3],[2,5]],
    foes: [['husk',9,2],['husk',9,6],['skitter',10,4],['husk',8,4],['spitter',11,3]] },
  { name: 'The Reed Ambush', objective: 'rout', brief: 'Something nests in the reeds. Watch the cover — theirs and yours.',
    map: ['rr..rr..rr..','r..s..w..r..','..rr.ww.rr..','.s..#bb#..s.','rr...bb...rr','.s..#bb#..s.','..rr.ww.rr..','r..s..w..r..','rr..rr..rr..'],
    heroes: [[1,1],[1,4],[1,7],[2,3],[2,5]],
    foes: [['skitter',9,1],['skitter',9,7],['spitter',10,4],['husk',8,3],['husk',8,5],['wraith',11,4]] },
  { name: 'Hold the Lantern', objective: 'defend', brief: 'Keep the shrine lantern lit for 6 rounds. If it drowns, the road is lost.',
    map: ['....~~......','..s.~~..s...','....bb......','.rr.bb..rr..','..L.bb......','.rr.bb..rr..','....bb......','..s.~~..s...','....~~......'],
    heroes: [[1,2],[1,4],[1,6],[3,3],[3,5]],
    foes: [['husk',10,1],['husk',10,7],['skitter',11,4],['spitter',9,4],['brute',11,2],['skitter',10,5]] },
  { name: 'Wreck of the Bellwether', objective: 'rout', brief: 'A sunken hull bars the road, and its crew never left.',
    map: ['..~~..##....','..~~.#..#s..','.w....#.....','..s..##..rr.','....b....L..','..s..##..rr.','.w....#.....','..~~.#..#s..','..~~..##....'],
    heroes: [[0,2],[0,4],[0,6],[1,3],[1,5]],
    foes: [['brute',8,4],['wraith',9,2],['wraith',9,6],['spitter',10,4],['husk',7,1],['husk',7,7],['skitter',10,7]] },
  { name: 'The Long Shallows', objective: 'survive', brief: 'The tide is coming in. Hold the causeway for 7 rounds, then the boats come.',
    map: ['ww..ww..ww..','w..s..s..w..','..ww..ww....','.s..bb..s...','....bb..L...','.s..bb..s...','..ww..ww....','w..s..s..w..','ww..ww..ww..'],
    heroes: [[1,2],[1,4],[1,6],[2,3],[2,5]],
    foes: [['skitter',10,1],['skitter',10,7],['husk',9,3],['husk',9,5],['spitter',11,4],['wraith',10,4],['brute',11,6]] },
  { name: 'The Storm Herald', objective: 'boss', brief: 'It wears the storm like a coat and rings no bell. End it, and the road opens.',
    map: ['....~~..s...','..s.~~......','....bb..##..','.rr.bb.#....','..L.bb...s..','.rr.bb.#....','....bb..##..','..s.~~......','....~~..s...'],
    heroes: [[1,2],[1,4],[1,6],[2,3],[2,5]],
    foes: [['herald',10,4],['wraith',9,2],['wraith',9,6],['spitter',11,1],['spitter',11,7],['brute',9,4],['skitter',8,4]] },
];

// ---------- state ----------
const G = {
  mode: 'title', missionIdx: 0, mission: null, units: [], queue: [], active: null,
  round: 1, selected: null, reachable: new Map(), hover: null, cursor: { x: 1, y: 4 },
  action: 'move', log: [], fx: [], floats: [], shake: 0, busy: false,
  lanternHp: 30, result: null, kills: 0, turnsTaken: 0, help: false, muted: false,
  unlocked: 1, grades: {}, seedLabel: '', time: 0, banner: '', bannerT: 0,
  forecast: null, mouse: { x: 0, y: 0 },
};
try {
  const save = JSON.parse(localStorage.getItem('tidebound-banner') || '{}');
  if (save.unlocked) G.unlocked = clamp(save.unlocked, 1, MISSIONS.length);
  if (save.grades) G.grades = save.grades;
} catch (e) { /* fresh start */ }
function persist() {
  try { localStorage.setItem('tidebound-banner', JSON.stringify({ unlocked: G.unlocked, grades: G.grades })); } catch (e) { /* private mode */ }
}

let uid = 1;
function makeUnit(kind, side, x, y) {
  const base = side === 'hero' ? CLASSES[kind] : ENEMIES[kind];
  return {
    id: uid++, kind, side, x, y, px: x, py: y,
    name: side === 'hero' ? HERO_NAMES[kind] : base.name,
    title: base.name, glyph: base.glyph, color: base.color, cloak: base.cloak,
    hp: base.hp, maxHp: base.hp, move: base.move, range: base.range,
    atk: base.atk, def: base.def, spd: base.spd, hit: base.hit, boss: !!base.boss,
    cds: {}, shield: 0, burn: 0, root: 0, stun: 0, buffAtk: 0,
    moved: false, acted: false, alive: true, flash: 0, bob: rnd() * 6.28,
  };
}
function tileAt(x, y) {
  if (!G.mission || x < 0 || y < 0 || x >= COLS || y >= ROWS) return '~';
  return G.mission.map[y][x];
}
function unitAt(x, y) { return G.units.find(u => u.alive && u.x === x && u.y === y) || null; }
function log(msg, color) {
  G.log.unshift({ msg, color: color || '#cfe3ee' });
  if (G.log.length > 7) G.log.pop();
}

// ---------- battle setup ----------
function startMission(idx, custom) {
  const m = custom || MISSIONS[idx];
  G.missionIdx = idx; G.mission = m; G.units = []; G.queue = [];
  G.round = 1; G.kills = 0; G.turnsTaken = 0; G.result = null; G.log = [];
  G.fx = []; G.floats = []; G.lanternHp = 30; G.busy = false; G.action = 'move';
  const kinds = Object.keys(CLASSES);
  m.heroes.forEach((pos, i) => G.units.push(makeUnit(kinds[i], 'hero', pos[0], pos[1])));
  m.foes.forEach(f => G.units.push(makeUnit(f[0], 'foe', f[1], f[2])));
  G.mode = 'battle';
  buildQueue();
  log(m.name + ' — ' + objectiveText(), '#ffe2a8');
  nextActivation();
}
function objectiveText() {
  const m = G.mission;
  if (!m) return '';
  if (m.objective === 'defend') return 'Defend the lantern: ' + Math.max(0, 7 - G.round) + ' rounds to hold';
  if (m.objective === 'survive') return 'Survive: ' + Math.max(0, 8 - G.round) + ' rounds until the boats';
  if (m.objective === 'boss') return 'Defeat the Storm Herald';
  return 'Rout the drowned host (' + G.units.filter(u => u.alive && u.side === 'foe').length + ' left)';
}
function buildQueue() {
  G.queue = G.units.filter(u => u.alive)
    .sort((a, b) => (b.spd - a.spd) || (a.id - b.id));
  G.units.forEach(u => { u.moved = false; u.acted = false; });
}
function skirmishMission(seed) {
  srand(seed);
  const base = MISSIONS[ri(0, MISSIONS.length - 2)];
  const pool = ['husk', 'skitter', 'spitter', 'wraith', 'brute'];
  const foes = [];
  const n = ri(5, 8);
  for (let i = 0; i < n; i++) {
    let x, y, guard = 0;
    do { x = ri(7, 11); y = ri(0, 8); guard++; }
    while (guard < 40 && (TERRAIN[base.map[y][x]].cost > 2 || foes.some(f => f[1] === x && f[2] === y)));
    foes.push([pick(pool), x, y]);
  }
  return { name: 'Skirmish — seed ' + seed, objective: 'rout', brief: 'A chance meeting on the causeway.',
           map: base.map, heroes: base.heroes, foes };
}

// ---------- movement & sight ----------
function reachableTiles(u) {
  const out = new Map();
  if (u.root > 0) return out;
  const seen = new Map([[key(u.x, u.y), 0]]);
  const frontier = [{ x: u.x, y: u.y, c: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.c - b.c);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const t = TERRAIN[tileAt(x, y)];
      if (t.cost > 2) continue;
      const occ = unitAt(x, y);
      if (occ && occ.side !== u.side) continue;
      const c = cur.c + t.cost;
      if (c > u.move) continue;
      if (seen.has(key(x, y)) && seen.get(key(x, y)) <= c) continue;
      seen.set(key(x, y), c);
      frontier.push({ x, y, c });
      if (!occ) out.set(key(x, y), c);
    }
  }
  out.delete(key(u.x, u.y));
  return out;
}
function losBlocked(a, b) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(a.x + (b.x - a.x) * i / steps);
    const y = Math.round(a.y + (b.y - a.y) * i / steps);
    if ((x !== a.x || y !== a.y) && (x !== b.x || y !== b.y) && TERRAIN[tileAt(x, y)].blockSight) return true;
  }
  return false;
}
function inRange(u, target, range) {
  const d = dist(u, target);
  return d >= 1 && d <= range && (range <= 1 || !losBlocked(u, target));
}
function hitChance(att, def, pierce) {
  let h = att.hit;
  if (!pierce && tileAt(def.x, def.y) === 'r') h -= 25;
  if (dist(att, def) > 1 && tileAt(att.x, att.y) === 's') h += 5;
  return clamp(h, 35, 99);
}
function damageOf(att, def, pierce, bonus) {
  let d = att.atk + (att.buffAtk || 0) + (bonus || 0);
  if (!pierce) d -= def.def + (tileAt(def.x, def.y) === 's' ? 2 : 0);
  return Math.max(1, d);
}

// ---------- effects & sound ----------
let audio = null;
function tone(freq, dur, type, vol, slide) {
  if (G.muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), audio.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.08, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* no audio */ }
}
const sfx = {
  move: () => tone(220, 0.08, 'triangle', 0.04, 60),
  hit: () => { tone(140, 0.16, 'sawtooth', 0.09, -80); tone(520, 0.07, 'square', 0.04, -200); },
  miss: () => tone(700, 0.12, 'sine', 0.05, -350),
  heal: () => { tone(523, 0.18, 'sine', 0.07); setTimeout(() => tone(784, 0.22, 'sine', 0.07), 90); },
  bell: () => { tone(880, 0.5, 'sine', 0.09); tone(1318, 0.4, 'sine', 0.05); },
  death: () => tone(180, 0.4, 'triangle', 0.09, -120),
  select: () => tone(440, 0.06, 'triangle', 0.04, 110),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.08), i * 140)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.08), i * 180)),
};
function burst(x, y, color, n, spread) {
  for (let i = 0; i < (n || 14); i++) {
    const a = rnd() * 6.28, v = (0.4 + rnd()) * (spread || 90);
    G.fx.push({ x: BX + x * TILE + TILE / 2, y: BY + y * TILE + TILE / 2,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.55 + rnd() * 0.4, color, r: 2 + rnd() * 3 });
  }
}
function floatText(x, y, text, color) {
  G.floats.push({ x: BX + x * TILE + TILE / 2, y: BY + y * TILE + 8, text, color: color || '#fff', life: 1.15 });
}
function banner(text) { G.banner = text; G.bannerT = 1.6; }

// ---------- combat ----------
function applyDamage(att, def, amount, label) {
  let left = amount;
  if (def.shield > 0) { const absorbed = Math.min(def.shield, left); def.shield -= absorbed; left -= absorbed; }
  def.hp -= left; def.flash = 0.25;
  floatText(def.x, def.y, (label || '') + '-' + amount, def.side === 'hero' ? '#ff9d8a' : '#ffe28a');
  burst(def.x, def.y, def.side === 'hero' ? '#ff8a70' : '#ffd76a', 12);
  sfx.hit(); G.shake = Math.max(G.shake, 3);
  if (def.hp <= 0 && def.alive) {
    def.alive = false; def.hp = 0;
    burst(def.x, def.y, '#bfe8ff', 26, 130); sfx.death();
    log(def.name + ' is taken by the tide.', def.side === 'hero' ? '#ff9d8a' : '#a8e6b0');
    if (def.side === 'foe') G.kills++;
    G.queue = G.queue.filter(u => u.alive);
  }
  return left;
}
function strike(att, def, opts) {
  opts = opts || {};
  const range = opts.range || att.range;
  if (!inRange(att, def, range)) return false;
  const hc = hitChance(att, def, opts.pierce);
  if (rnd() * 100 > hc) {
    floatText(def.x, def.y, 'MISS', '#9fc6d8'); sfx.miss();
    log(att.name + ' misses ' + def.name + ' (' + hc + '%).', '#9fc6d8');
    return true;
  }
  const dmg = damageOf(att, def, opts.pierce, opts.bonus);
  log(att.name + ' hits ' + def.name + ' for ' + dmg + '.', att.side === 'hero' ? '#ffe2a8' : '#ffb0a0');
  applyDamage(att, def, dmg);
  if (opts.onHit && def.alive) opts.onHit(def);
  return true;
}
function healUnit(u, amount) {
  const healed = Math.min(amount, u.maxHp - u.hp);
  u.hp += healed;
  floatText(u.x, u.y, '+' + healed, '#9dffb0'); burst(u.x, u.y, '#9dffb0', 10, 60); sfx.heal();
  return healed;
}
function pushUnit(u, fromX, fromY, tiles) {
  for (let i = 0; i < tiles; i++) {
    const dx = Math.sign(u.x - fromX), dy = Math.sign(u.y - fromY);
    const nx = u.x + (Math.abs(u.x - fromX) >= Math.abs(u.y - fromY) ? dx : 0);
    const ny = u.y + (Math.abs(u.x - fromX) >= Math.abs(u.y - fromY) ? 0 : dy);
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) break;
    if (TERRAIN[tileAt(nx, ny)].cost > 2 || unitAt(nx, ny)) break;
    u.x = nx; u.y = ny;
  }
}
function pullUnit(u, toX, toY, tiles) {
  for (let i = 0; i < tiles; i++) {
    if (dist(u, { x: toX, y: toY }) <= 1) break;
    const dx = Math.sign(toX - u.x), dy = Math.sign(toY - u.y);
    const nx = u.x + (Math.abs(toX - u.x) >= Math.abs(toY - u.y) ? dx : 0);
    const ny = u.y + (Math.abs(toX - u.x) >= Math.abs(toY - u.y) ? 0 : dy);
    if (TERRAIN[tileAt(nx, ny)].cost > 2 || unitAt(nx, ny)) break;
    u.x = nx; u.y = ny;
  }
}

// ---------- abilities ----------
function abilityOf(u, id) {
  const c = CLASSES[u.kind];
  return c ? c.abilities.find(a => a.id === id) : null;
}
function useAbility(u, id, target) {
  const ab = abilityOf(u, id);
  if (!ab || (u.cds[id] || 0) > 0) return false;
  let ok = true;
  if (id === 'flare') ok = strike(u, target, { range: 2, bonus: 1, onHit: d => { d.burn = 2; floatText(d.x, d.y, 'BURNING', '#ffb454'); } });
  else if (id === 'bulwark') {
    G.units.filter(a => a.alive && a.side === 'hero' && dist(a, u) <= 1)
      .forEach(a => { a.shield += 8; floatText(a.x, a.y, 'SHIELD 8', '#bfe8ff'); burst(a.x, a.y, '#bfe8ff', 8, 55); });
    sfx.bell(); log(u.name + ' raises Bulwark Light.', '#bfe8ff');
  } else if (id === 'pierce') ok = strike(u, target, { range: 4, pierce: true, bonus: 2 });
  else if (id === 'drag') ok = strike(u, target, { range: 3, onHit: d => pullUnit(d, u.x, u.y, 2) });
  else if (id === 'mend') {
    if (!target || target.side !== 'hero' || dist(u, target) > 3) return false;
    log(u.name + ' mends ' + target.name + '.', '#9dffb0'); healUnit(target, 12);
  } else if (id === 'wave') {
    if (!target || dist(u, target) > 2) return false;
    const hit = G.units.filter(e => e.alive && e.side === 'foe' && Math.abs(e.x - target.x) <= 1 && Math.abs(e.y - target.y) <= 1);
    if (!hit.length) return false;
    hit.forEach(e => { applyDamage(u, e, damageOf(u, e, false, 0)); if (e.alive) pushUnit(e, u.x, u.y, 1); });
    burst(target.x, target.y, '#6db7ff', 30, 150); sfx.hit();
    log(u.name + ' calls a Crosswave!', '#9fd0ff');
  } else if (id === 'snare') ok = strike(u, target, { range: 3, bonus: -2, onHit: d => { d.root = 1; floatText(d.x, d.y, 'ROOTED', '#c3e88d'); } });
  else if (id === 'volley') { ok = strike(u, target, { range: 3, bonus: -2 }); if (ok && target.alive) strike(u, target, { range: 3, bonus: -2 }); }
  else if (id === 'toll') ok = strike(u, target, { range: 3, bonus: -3, onHit: d => { d.stun = 1; floatText(d.x, d.y, 'STUNNED', '#e8b4ff'); } });
  else if (id === 'chime') {
    G.units.filter(a => a.alive && a.side === 'hero').forEach(a => { a.buffAtk = 3; floatText(a.x, a.y, 'ATK +3', '#e8b4ff'); });
    sfx.bell(); log(u.name + ' rings the War Chime: +3 attack.', '#e8b4ff');
  } else ok = false;
  if (ok) { u.cds[id] = ab.cd; u.acted = true; }
  return ok;
}

// ---------- turn flow ----------
function checkEnd() {
  if (G.mode !== 'battle' || G.result) return true;
  const heroes = G.units.filter(u => u.alive && u.side === 'hero');
  const foes = G.units.filter(u => u.alive && u.side === 'foe');
  const m = G.mission;
  let win = null, why = '';
  if (!heroes.length) { win = false; why = 'The last lantern goes under.'; }
  else if (m.objective === 'boss' && !foes.some(f => f.boss)) { win = true; why = 'The Storm Herald breaks like a wave on stone.'; }
  else if ((m.objective === 'rout') && !foes.length) { win = true; why = 'The causeway is quiet. The road is open.'; }
  else if (m.objective === 'defend' && G.lanternHp <= 0) { win = false; why = 'The shrine lantern drowns.'; }
  else if (m.objective === 'defend' && G.round > 6) { win = true; why = 'Dawn. The lantern still burns.'; }
  else if (m.objective === 'survive' && G.round > 7) { win = true; why = 'The boats come over the shallows.'; }
  else if (!foes.length && m.objective !== 'rout') { win = true; why = 'Nothing left to hold against.'; }
  if (win === null) return false;
  const fallen = G.units.filter(u => u.side === 'hero' && !u.alive).length;
  const grade = !win ? '—' : (fallen === 0 && G.round <= 6 ? 'S' : fallen === 0 ? 'A' : fallen === 1 ? 'B' : 'C');
  G.result = { win, why, grade, rounds: G.round, kills: G.kills, fallen };
  G.mode = 'end';
  if (win) {
    sfx.win();
    if (G.missionIdx >= 0 && G.missionIdx < MISSIONS.length) {
      const prev = G.grades[G.missionIdx];
      const rank = { S: 4, A: 3, B: 2, C: 1 };
      if (!prev || rank[grade] > rank[prev]) G.grades[G.missionIdx] = grade;
      G.unlocked = clamp(Math.max(G.unlocked, G.missionIdx + 2), 1, MISSIONS.length);
      persist();
    }
  } else sfx.lose();
  return true;
}
function startOfTurn(u) {
  if (u.burn > 0) { u.burn--; log(u.name + ' burns.', '#ffb454'); applyDamage(u, u, 3, 'burn '); }
  // lantern shrine mends its neighbours
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (tileAt(x, y) === 'L' && dist(u, { x, y }) <= 1 && u.side === 'hero' && u.hp < u.maxHp) healUnit(u, 4);
  }
}
function nextActivation() {
  if (checkEnd()) return;
  while (G.queue.length && !G.queue[0].alive) G.queue.shift();
  if (!G.queue.length) {
    G.round++;
    G.units.forEach(u => {
      Object.keys(u.cds).forEach(k => { if (u.cds[k] > 0) u.cds[k]--; });
      u.buffAtk = 0;
    });
    if (checkEnd()) return;
    buildQueue();
    banner('Round ' + G.round);
    log('— Round ' + G.round + ' — ' + objectiveText(), '#8fb8cc');
    if (G.mission.objective === 'defend' || G.mission.objective === 'survive') {
      // reinforcements wade in from the east edge
      if (G.round <= 5) {
        const kind = pick(['husk', 'skitter', 'spitter']);
        const y = ri(1, 7);
        if (!unitAt(11, y) && TERRAIN[tileAt(11, y)].cost <= 2) {
          const f = makeUnit(kind, 'foe', 11, y);
          G.units.push(f); G.queue.push(f);
          log('Another ' + f.name + ' wades in!', '#ffb0a0');
        }
      }
    }
  }
  G.active = G.queue[0];
  G.selected = G.active;
  G.action = 'move';
  G.turnsTaken++;
  startOfTurn(G.active);
  if (!G.active.alive) { G.queue.shift(); nextActivation(); return; }
  if (G.active.stun > 0) {
    G.active.stun = 0;
    floatText(G.active.x, G.active.y, 'STUNNED', '#e8b4ff');
    log(G.active.name + ' is stunned and loses the turn.', '#e8b4ff');
    setTimeout(() => { if (G.mode === 'battle') endActivation(); }, 650);
    G.busy = true;
    return;
  }
  G.reachable = reachableTiles(G.active);
  G.cursor = { x: G.active.x, y: G.active.y };
  if (G.active.side === 'foe') {
    G.busy = true;
    const foe = G.active;
    setTimeout(() => enemyTurn(foe), 620);
  } else {
    G.busy = false;
    sfx.select();
  }
}
function endActivation() {
  if (G.mode !== 'battle') return;
  if (G.active) { if (G.active.root > 0) G.active.root--; }
  G.queue.shift();
  G.busy = false;
  nextActivation();
}
function afterPlayerAction() {
  if (checkEnd()) return;
  const u = G.active;
  if (u.acted && (u.moved || G.reachable.size === 0)) { endActivation(); return; }
  G.reachable = u.moved ? new Map() : reachableTiles(u);
  if (u.acted) G.action = 'move';
}

// ---------- enemy AI ----------
function bestTileToward(u, targets) {
  const reach = reachableTiles(u);
  let best = { x: u.x, y: u.y }, bestScore = -1e9;
  const consider = (x, y) => {
    let score = 0;
    for (const t of targets) {
      const d = Math.abs(x - t.x) + Math.abs(y - t.y);
      if (d <= u.range && (u.range <= 1 || !losBlocked({ x, y }, t))) score += 100 - t.hp;
      score -= d * 4;
    }
    if (tileAt(x, y) === 'r') score += 9;
    if (tileAt(x, y) === 's') score += 6;
    if (tileAt(x, y) === 'w') score -= 5;
    if (score > bestScore) { bestScore = score; best = { x, y }; }
  };
  consider(u.x, u.y);
  reach.forEach((c, k) => { const [x, y] = k.split(',').map(Number); consider(x, y); });
  return best;
}
function enemyTurn(u) {
  if (G.mode !== 'battle' || !u.alive || G.active !== u) return;
  const heroes = G.units.filter(a => a.alive && a.side === 'hero');
  if (!heroes.length) { checkEnd(); return; }
  // defend objective: some foes go for the lantern itself
  let lantern = null;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (tileAt(x, y) === 'L') lantern = { x, y };
  const huntLantern = G.mission.objective === 'defend' && lantern && (u.kind === 'brute' || u.kind === 'skitter');
  const targets = huntLantern ? [lantern] : heroes;
  const dest = bestTileToward(u, targets);
  const steps = [];
  let cx = u.x, cy = u.y, guard = 0;
  while ((cx !== dest.x || cy !== dest.y) && guard++ < 12) {
    const opts = [[1,0],[-1,0],[0,1],[0,-1]]
      .map(([dx, dy]) => ({ x: cx + dx, y: cy + dy }))
      .filter(p => p.x >= 0 && p.y >= 0 && p.x < COLS && p.y < ROWS &&
        TERRAIN[tileAt(p.x, p.y)].cost <= 2 && !unitAt(p.x, p.y))
      .sort((a, b) => (Math.abs(a.x - dest.x) + Math.abs(a.y - dest.y)) - (Math.abs(b.x - dest.x) + Math.abs(b.y - dest.y)));
    if (!opts.length) break;
    cx = opts[0].x; cy = opts[0].y; steps.push({ x: cx, y: cy });
  }
  let i = 0;
  const walk = () => {
    if (G.mode !== 'battle') return;
    if (i < steps.length) { u.x = steps[i].x; u.y = steps[i].y; i++; sfx.move(); setTimeout(walk, 150); return; }
    u.moved = true;
    setTimeout(() => {
      if (G.mode !== 'battle' || !u.alive) return;
      if (huntLantern && dist(u, lantern) <= u.range) {
        G.lanternHp -= u.atk;
        floatText(lantern.x, lantern.y, 'LANTERN -' + u.atk, '#ffb454');
        burst(lantern.x, lantern.y, '#ffb454', 16, 110); sfx.hit(); G.shake = 5;
        log(u.name + ' batters the lantern (' + Math.max(0, G.lanternHp) + ' left).', '#ffb454');
      } else {
        const inR = heroes.filter(h => h.alive && inRange(u, h, u.range))
          .sort((a, b) => a.hp - b.hp);
        if (inR.length) {
          // boss tolls the storm every few rounds: splash around its target
          strike(u, inR[0]);
          if (u.boss && G.round % 3 === 0) {
            heroes.filter(h => h.alive && h !== inR[0] && dist(h, inR[0]) <= 1)
              .forEach(h => applyDamage(u, h, 5, 'storm '));
            banner('The Herald calls the storm!');
          }
        }
      }
      u.acted = true;
      setTimeout(() => endActivation(), 520);
    }, 260);
  };
  walk();
}

// ---------- rendering ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, color, align, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function tileCenter(x, y) { return { x: BX + x * TILE + TILE / 2, y: BY + y * TILE + TILE / 2 }; }

function drawBackdrop() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d2733'); g.addColorStop(0.55, '#0a1e2b'); g.addColorStop(1, '#06131d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // moon + drifting cloud bands
  ctx.fillStyle = 'rgba(240,248,255,0.9)';
  ctx.beginPath(); ctx.arc(1175, 58, 26, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(13,39,51,0.55)';
  ctx.beginPath(); ctx.arc(1162, 50, 22, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(160,200,220,0.05)';
  for (let i = 0; i < 5; i++) {
    const y = 30 + i * 26, off = ((G.time * (6 + i * 3)) % 1400) - 100;
    ctx.beginPath(); ctx.ellipse(off, y, 260, 13, 0, 0, 6.29); ctx.fill();
  }
  // rain streaks
  ctx.strokeStyle = 'rgba(170,215,240,0.13)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = ((i * 173 + G.time * 260) % 1320) - 20;
    const y = ((i * 97 + G.time * 520) % 760) - 20;
    ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 13);
  }
  ctx.stroke();
}

function drawTile(x, y) {
  const t = tileAt(x, y);
  const px = BX + x * TILE, py = BY + y * TILE;
  const checker = (x + y) % 2 === 0;
  if (t === '~') {
    ctx.fillStyle = checker ? '#123c52' : '#0f3449';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(140,210,240,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = py + 18 + i * 26 + Math.sin(G.time * 2 + x * 1.3 + y + i * 2) * 3;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + TILE / 2, wy - 7, px + TILE - 8, wy);
      ctx.stroke();
    }
    return;
  }
  const base = { '.': checker ? '#3d4a42' : '#36443c', 'b': '#6b4e2e', 'r': '#2e4a38',
                 's': '#5a6068', 'w': '#27566b', '#': '#2c3438', 'L': '#4a4232' }[t];
  ctx.fillStyle = base; ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(6,18,24,0.55)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  if (t === '.') { // causeway stones
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.ellipse(px + 20 + (x * 7 % 24), py + 22 + (y * 11 % 22), 13, 6, 0.4, 0, 6.29); ctx.fill();
  } else if (t === 'b') { // planks
    ctx.strokeStyle = 'rgba(40,24,10,0.7)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px, py + i * TILE / 4); ctx.lineTo(px + TILE, py + i * TILE / 4); ctx.stroke(); }
    ctx.fillStyle = '#3a2a16';
    ctx.fillRect(px + 5, py + 5, 4, 4); ctx.fillRect(px + TILE - 9, py + TILE - 9, 4, 4);
  } else if (t === 'r') { // reeds
    ctx.strokeStyle = '#7fae6a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const rx = px + 10 + i * 10, sway = Math.sin(G.time * 1.6 + x + i) * 4;
      ctx.beginPath(); ctx.moveTo(rx, py + TILE - 6);
      ctx.quadraticCurveTo(rx + sway, py + 30, rx + sway * 1.6, py + 10 + (i % 3) * 6); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  } else if (t === 's') {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.moveTo(px + 8, py + TILE - 10); ctx.lineTo(px + 22, py + 16);
    ctx.lineTo(px + 44, py + 12); ctx.lineTo(px + TILE - 8, py + TILE - 10); ctx.closePath(); ctx.fill();
  } else if (t === 'w') {
    ctx.strokeStyle = 'rgba(170,225,250,0.5)'; ctx.lineWidth = 2;
    const wy = py + TILE / 2 + Math.sin(G.time * 2.4 + x * 2 + y) * 4;
    ctx.beginPath(); ctx.moveTo(px + 10, wy);
    ctx.quadraticCurveTo(px + TILE / 2, wy - 8, px + TILE - 10, wy); ctx.stroke();
  } else if (t === '#') {
    ctx.fillStyle = '#46525a';
    ctx.beginPath(); ctx.moveTo(px + 4, py + TILE - 4); ctx.lineTo(px + 16, py + 14);
    ctx.lineTo(px + 38, py + 4); ctx.lineTo(px + TILE - 6, py + 26); ctx.lineTo(px + TILE - 4, py + TILE - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.moveTo(px + 16, py + 14); ctx.lineTo(px + 38, py + 4); ctx.lineTo(px + 40, py + 30); ctx.lineTo(px + 22, py + 34); ctx.closePath(); ctx.fill();
  } else if (t === 'L') {
    const c = tileCenter(x, y);
    const glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 58);
    glow.addColorStop(0, 'rgba(255,190,90,0.55)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(px - 26, py - 26, TILE + 52, TILE + 52);
    ctx.fillStyle = '#2c2416'; ctx.fillRect(c.x - 3, c.y - 6, 6, 30);
    ctx.fillStyle = '#ffb454'; rr(c.x - 10, c.y - 30, 20, 26, 4); ctx.fill();
    ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(c.x, c.y - 17, 6 + Math.sin(G.time * 5) * 1.2, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#1c150a'; ctx.lineWidth = 2; rr(c.x - 10, c.y - 30, 20, 26, 4); ctx.stroke();
    if (G.mission && G.mission.objective === 'defend') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(px + 6, py + TILE - 15, TILE - 12, 9, 4); ctx.fill();
      ctx.fillStyle = '#ffb454'; rr(px + 7, py + TILE - 14, (TILE - 14) * clamp(G.lanternHp / 30, 0, 1), 7, 3); ctx.fill();
    }
  }
}

function drawUnit(u) {
  const c = tileCenter(u.x, u.y);
  const bobY = Math.sin(G.time * 2.2 + u.bob) * 2;
  const isActive = G.active === u && G.mode === 'battle';
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 24, 20, 7, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#ffd76a' : '#ff7a66';
  ctx.lineWidth = isActive ? 4 : 2.5;
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 23, isActive ? 24 + Math.sin(G.time * 5) * 2 : 21, 8, 0, 0, 6.29); ctx.stroke();
  const s = u.boss ? 1.28 : u.kind === 'brute' ? 1.14 : 1;
  ctx.save(); ctx.translate(c.x, c.y + bobY); ctx.scale(s, s);
  // cloak
  ctx.fillStyle = u.flash > 0 ? '#ffffff' : u.cloak;
  ctx.beginPath();
  ctx.moveTo(-15, 22); ctx.quadraticCurveTo(-17, -6, -8, -16);
  ctx.lineTo(8, -16); ctx.quadraticCurveTo(17, -6, 15, 22);
  ctx.quadraticCurveTo(0, 16, -15, 22); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  // sash / trim in class colour
  ctx.fillStyle = u.color;
  ctx.fillRect(-11, 2, 22, 5);
  // head + hood
  ctx.fillStyle = u.side === 'hero' ? '#f2c9a0' : '#b9cdbd';
  ctx.beginPath(); ctx.arc(0, -20, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = u.cloak;
  ctx.beginPath(); ctx.arc(0, -23, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  if (u.side === 'foe') { // drowned eyes
    ctx.fillStyle = '#bff3ff';
    ctx.beginPath(); ctx.arc(-3.4, -20, 1.7, 0, 6.29); ctx.arc(3.4, -20, 1.7, 0, 6.29); ctx.fill();
  }
  if (u.boss) { // storm crown
    ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const dx of [-9, -3, 3, 9]) {
      ctx.beginPath(); ctx.moveTo(dx, -29); ctx.lineTo(dx * 1.5, -40 - Math.abs(dx)); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  // weapon / tool by kind
  ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const wx = 15, wy = -4;
  if (u.kind === 'warden') { ctx.fillStyle = '#ffb454'; rr(wx - 4, wy - 12, 9, 12, 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx, wy + 16); ctx.stroke(); }
  else if (u.kind === 'harpooner' || u.kind === 'spitter') { ctx.beginPath(); ctx.moveTo(wx - 6, wy + 16); ctx.lineTo(wx + 8, wy - 20); ctx.stroke(); ctx.fillStyle = '#e8e2d2'; ctx.beginPath(); ctx.moveTo(wx + 8, wy - 24); ctx.lineTo(wx + 13, wy - 15); ctx.lineTo(wx + 4, wy - 14); ctx.closePath(); ctx.fill(); }
  else if (u.kind === 'bellkeeper' || u.kind === 'herald') { ctx.fillStyle = '#e8c96a'; ctx.beginPath(); ctx.arc(wx, wy - 6, 8, Math.PI, 0); ctx.lineTo(wx + 9, wy + 4); ctx.lineTo(wx - 9, wy + 4); ctx.closePath(); ctx.fill(); }
  else if (u.kind === 'netter') { ctx.strokeStyle = '#c3e88d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(wx, wy - 4, 10, 0, 6.29); ctx.stroke(); ctx.beginPath(); ctx.moveTo(wx - 10, wy - 4); ctx.lineTo(wx + 10, wy - 4); ctx.moveTo(wx, wy - 14); ctx.lineTo(wx, wy + 6); ctx.stroke(); }
  else if (u.kind === 'tidecaller') { ctx.strokeStyle = '#6db7ff'; ctx.beginPath(); ctx.moveTo(wx, wy + 16); ctx.quadraticCurveTo(wx + 8, wy, wx, wy - 18); ctx.stroke(); ctx.fillStyle = '#bfe8ff'; ctx.beginPath(); ctx.arc(wx, wy - 20, 4.5, 0, 6.29); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(wx - 4, wy + 14); ctx.lineTo(wx + 7, wy - 14); ctx.stroke(); }
  ctx.lineCap = 'butt';
  ctx.restore();
  // name + hp
  text(u.name, c.x, c.y - 44 * s, 12.5, u.side === 'hero' ? '#ffe9bd' : '#ffc9bd', 'center', 700);
  const bw = 46;
  ctx.fillStyle = 'rgba(4,12,16,0.75)'; rr(c.x - bw / 2, c.y - 38 * s, bw, 7, 3); ctx.fill();
  ctx.fillStyle = u.hp / u.maxHp > 0.45 ? '#7dd87d' : u.hp / u.maxHp > 0.22 ? '#ffb454' : '#ff7a66';
  rr(c.x - bw / 2 + 1, c.y - 38 * s + 1, (bw - 2) * clamp(u.hp / u.maxHp, 0, 1), 5, 2); ctx.fill();
  if (u.shield > 0) text('⛨' + u.shield, c.x + bw / 2 + 12, c.y - 34 * s, 11, '#bfe8ff', 'left', 700);
  const marks = [];
  if (u.burn > 0) marks.push('🔥');
  if (u.root > 0) marks.push('⛓');
  if (u.stun > 0) marks.push('✦');
  if (marks.length) text(marks.join(' '), c.x, c.y + 36, 12, '#fff', 'center', 700);
  if (u.side === 'hero' && u.moved && u.acted && G.mode === 'battle') {
    ctx.fillStyle = 'rgba(6,18,24,0.45)';
    ctx.beginPath(); ctx.arc(c.x, c.y, 26, 0, 6.29); ctx.fill();
    text('done', c.x, c.y + 36, 11, '#9fc6d8', 'center', 700);
  }
}

const SBX = 848;
function drawSidebar() {
  ctx.fillStyle = 'rgba(8,24,33,0.92)'; rr(SBX, 78, 398, 606, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.35)'; ctx.lineWidth = 1.5; rr(SBX, 78, 398, 606, 12); ctx.stroke();
  text('TURN ORDER', SBX + 18, 102, 15, '#ffd76a', 'left', 700);
  text('Round ' + G.round, SBX + 380, 102, 15, '#cfe3ee', 'right', 700);
  // initiative queue chips
  const order = G.queue.filter(u => u.alive);
  order.slice(0, 8).forEach((u, i) => {
    const x = SBX + 18 + i * 42, y = 118;
    ctx.fillStyle = i === 0 ? (u.side === 'hero' ? '#7a5a1d' : '#7a2d1d') : 'rgba(255,255,255,0.07)';
    rr(x, y, 38, 46, 8); ctx.fill();
    if (i === 0) { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; rr(x, y, 38, 46, 8); ctx.stroke(); }
    ctx.fillStyle = u.cloak; ctx.beginPath(); ctx.arc(x + 19, y + 17, 11, 0, 6.29); ctx.fill();
    text(u.glyph, x + 19, y + 17, 14, u.color, 'center', 700);
    text(u.name.slice(0, 5), x + 19, y + 37, 10.5, i === 0 ? '#ffe9bd' : '#9fc6d8', 'center', 600);
  });
  if (order.length > 8) text('+' + (order.length - 8), SBX + 18 + 8 * 42, 141, 13, '#9fc6d8', 'left', 700);

  const u = G.selected || G.active;
  let y = 186;
  if (u) {
    ctx.fillStyle = u.cloak; ctx.beginPath(); ctx.arc(SBX + 40, y + 22, 24, 0, 6.29); ctx.fill();
    text(u.glyph, SBX + 40, y + 22, 24, u.color, 'center', 700);
    text(u.name + ' — ' + u.title, SBX + 76, y + 12, 19, '#fff3d6', 'left', 700);
    text('HP ' + u.hp + '/' + u.maxHp + (u.shield ? '  ⛨' + u.shield : '') +
         '   Move ' + u.move + '   Range ' + u.range +
         '   ATK ' + (u.atk + u.buffAtk) + '   DEF ' + u.def + '   SPD ' + u.spd,
         SBX + 76, y + 36, 13, '#cfe3ee', 'left', 600);
    if (u.side === 'hero' && CLASSES[u.kind]) text(CLASSES[u.kind].blurb, SBX + 18, y + 62, 13.5, '#8fb8cc', 'left', 500);
    y += 84;
  }
  // action buttons (player's activation)
  const mine = G.active && G.active.side === 'hero' && !G.busy && G.mode === 'battle';
  G.buttons = [];
  if (mine) {
    const a = G.active;
    const btns = [
      { id: 'attack', label: '⚔ Attack (range ' + a.range + ')', key: '1', disabled: a.acted },
    ];
    CLASSES[a.kind].abilities.forEach((ab, i) => {
      const cd = a.cds[ab.id] || 0;
      btns.push({ id: ab.id, label: '✦ ' + ab.name + (cd ? '  (cd ' + cd + ')' : ''), key: String(i + 2),
                  disabled: a.acted || cd > 0, desc: ab.desc });
    });
    btns.push({ id: 'wait', label: '⏳ Wait / End turn', key: 'Space', disabled: false });
    btns.forEach((b, i) => {
      const by = y + i * 44;
      const sel = G.action === b.id;
      ctx.fillStyle = b.disabled ? 'rgba(255,255,255,0.05)' : sel ? '#7a5a1d' : 'rgba(255,215,106,0.13)';
      rr(SBX + 18, by, 362, 38, 9); ctx.fill();
      ctx.strokeStyle = sel ? '#ffd76a' : 'rgba(255,215,106,0.3)'; ctx.lineWidth = sel ? 2 : 1;
      rr(SBX + 18, by, 362, 38, 9); ctx.stroke();
      text(b.label, SBX + 34, by + 19, 16, b.disabled ? '#6d8593' : '#ffe9bd', 'left', 700);
      text(b.key, SBX + 366, by + 19, 12.5, '#8fb8cc', 'right', 600);
      G.buttons.push({ ...b, x: SBX + 18, y: by, w: 362, h: 38 });
    });
    const cur = btns.find(b => b.id === G.action);
    y += btns.length * 44 + 6;
    if (cur && cur.desc) { text(cur.desc, SBX + 18, y, 13, '#a8c8d8', 'left', 500); y += 22; }
    text(a.moved ? 'Moved ✓' : 'Blue tiles: move', SBX + 18, y, 13.5, '#8fd0ff', 'left', 600);
    text(a.acted ? 'Acted ✓' : 'Red ring: target in range', SBX + 200, y, 13.5, '#ff9d8a', 'left', 600);
    y += 26;
  } else if (G.mode === 'battle') {
    text(G.active ? G.active.name + ' is moving…' : '', SBX + 18, y + 10, 16, '#ffb0a0', 'left', 700);
    y += 44;
  }
  // forecast
  if (G.forecast) {
    ctx.fillStyle = 'rgba(255,122,102,0.14)'; rr(SBX + 18, y, 362, 34, 8); ctx.fill();
    text(G.forecast, SBX + 30, y + 17, 14.5, '#ffd9d0', 'left', 700);
    y += 44;
  }
  // log
  text('BATTLE LOG', SBX + 18, Math.max(y + 8, 520), 13, '#ffd76a', 'left', 700);
  G.log.slice(0, 6).forEach((l, i) => {
    text(l.msg.length > 52 ? l.msg.slice(0, 52) + '…' : l.msg, SBX + 18, Math.max(y + 8, 520) + 24 + i * 21, 13.5, l.color, 'left', 500);
  });
}

function drawBattle() {
  drawBackdrop();
  // header
  text('TIDEBOUND BANNER', 34, 34, 27, '#ffe9bd', 'left', 700);
  if (G.mission) {
    text(G.mission.name, 34, 62, 16, '#cfe3ee', 'left', 600);
    text(objectiveText(), 826, 40, 16, '#ffd76a', 'right', 700);
    text('H help · M ' + (G.muted ? 'unmute' : 'mute') + ' · Esc title', 826, 64, 12.5, '#8fb8cc', 'right', 500);
  }
  ctx.save();
  if (G.shake > 0) ctx.translate((rnd() - 0.5) * G.shake, (rnd() - 0.5) * G.shake);
  // board frame
  ctx.fillStyle = 'rgba(4,14,20,0.8)'; rr(BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(x, y);
  const a = G.active;
  const mine = a && a.side === 'hero' && !G.busy && G.mode === 'battle';
  if (mine && !a.moved && G.action === 'move') {
    G.reachable.forEach((c, k) => {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(90,180,255,0.34)';
      rr(BX + x * TILE + 3, BY + y * TILE + 3, TILE - 6, TILE - 6, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(160,220,255,0.8)'; ctx.lineWidth = 1.5;
      rr(BX + x * TILE + 3, BY + y * TILE + 3, TILE - 6, TILE - 6, 8); ctx.stroke();
    });
  }
  if (mine && !a.acted && G.action !== 'move' && G.action !== 'wait') {
    const range = G.action === 'attack' ? a.range : (abilityOf(a, G.action) || {}).range || 0;
    const selfTarget = range === 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - a.x) + Math.abs(y - a.y);
      if (selfTarget ? d <= 1 : (d >= 1 && d <= range)) {
        ctx.fillStyle = 'rgba(255,122,102,0.30)';
        rr(BX + x * TILE + 3, BY + y * TILE + 3, TILE - 6, TILE - 6, 8); ctx.fill();
      }
    }
    G.units.filter(u => u.alive && u.side !== a.side && inRange(a, u, Math.max(range, 1))).forEach(u => {
      const c = tileCenter(u.x, u.y);
      ctx.strokeStyle = '#ff5a44'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y, 29 + Math.sin(G.time * 6) * 2, 0, 6.29); ctx.stroke();
      text('⚔', c.x + 24, c.y - 24, 16, '#ff8a70', 'center', 700);
    });
  }
  // cursor
  if (G.mode === 'battle') {
    ctx.strokeStyle = 'rgba(255,243,214,0.9)'; ctx.lineWidth = 2.5;
    rr(BX + G.cursor.x * TILE + 2, BY + G.cursor.y * TILE + 2, TILE - 4, TILE - 4, 9); ctx.stroke();
    const t = TERRAIN[tileAt(G.cursor.x, G.cursor.y)];
    if (t && t.name) text(t.name + (t.desc ? ' · ' + t.desc : ''), BX + 4, BY + ROWS * TILE + 22, 13, '#8fb8cc', 'left', 500);
  }
  G.units.filter(u => u.alive).sort((p, q) => p.y - q.y).forEach(drawUnit);
  // particles + floats
  G.fx.forEach(p => {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  });
  ctx.globalAlpha = 1;
  G.floats.forEach(f => {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    text(f.text, f.x, f.y, 17, f.color, 'center', 700);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  drawSidebar();
  if (G.bannerT > 0) {
    ctx.globalAlpha = clamp(G.bannerT, 0, 1);
    ctx.fillStyle = 'rgba(6,18,24,0.72)'; rr(240, 300, 460, 64, 14); ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; rr(240, 300, 460, 64, 14); ctx.stroke();
    text(G.banner, 470, 332, 30, '#ffe9bd', 'center', 700);
    ctx.globalAlpha = 1;
  }
  if (G.help) drawHelp();
}

function drawHelp() {
  ctx.fillStyle = 'rgba(4,12,17,0.88)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(10,30,42,0.97)'; rr(290, 90, 700, 540, 16); ctx.fill();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; rr(290, 90, 700, 540, 16); ctx.stroke();
  text('HOW TO HOLD THE CAUSEWAY', 640, 132, 26, '#ffe9bd', 'center', 700);
  const lines = [
    'Units act in TURN ORDER (top right), fastest first each round.',
    'On your turn: move on the blue tiles, then take one action —',
    'attack or an ability (keys 1–3, or click the buttons). Either order.',
    '',
    'Reeds give cover (-25% to be hit). Old stone gives +2 defence.',
    'Shallows cost 2 movement. Deep water and wreck rock block you;',
    'rock also blocks sight. Stand by a lantern shrine to mend.',
    '',
    'Abilities have cooldowns: Flare Brand burns, Snare Net roots,',
    'Deep Toll stuns, Mend heals, Crosswave shoves, War Chime buffs.',
    'Hover an enemy in range to see the forecast before you strike.',
    '',
    'Mouse: click tiles, enemies and buttons.  Arrows/WASD: cursor.',
    'Enter: confirm tile.  Space: wait / end turn.  H: this help.  M: mute.',
    '',
    'Win the mission objective shown at the top. Grades: S A B C.',
    'Press H or Esc to return.',
  ];
  lines.forEach((l, i) => text(l, 640, 176 + i * 26, 16.5, '#d8ecf5', 'center', 500));
}

function drawTitle() {
  drawBackdrop();
  // a drowned causeway vista across the lower half
  for (let i = 0; i < 26; i++) {
    const x = i * 52, y = 560 + Math.sin(i * 1.7) * 10;
    ctx.fillStyle = i % 2 ? '#2c3e36' : '#33463c';
    ctx.fillRect(x, y, 50, 170);
    ctx.fillStyle = 'rgba(120,200,235,0.16)'; ctx.fillRect(x, y + 44 + (i % 3) * 22, 50, 5);
  }
  // lantern posts receding
  [120, 330, 560, 810, 1080].forEach((x, i) => {
    const y = 545 - i * 4, s = 1 - i * 0.09;
    const glow = ctx.createRadialGradient(x, y - 60 * s, 4, x, y - 60 * s, 90 * s);
    glow.addColorStop(0, 'rgba(255,190,90,0.6)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 90, y - 160, 180, 190);
    ctx.fillStyle = '#1c150a'; ctx.fillRect(x - 3, y - 52 * s, 6, 62 * s);
    ctx.fillStyle = '#ffb454'; rr(x - 11 * s, y - 82 * s, 22 * s, 30 * s, 4); ctx.fill();
    ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(x, y - 67 * s, 7 * s, 0, 6.29); ctx.fill();
  });
  text('TIDEBOUND BANNER', 640, 92, 62, '#ffe9bd', 'center', 700);
  text('Turn-based tactics on the drowned causeway — five lantern-keepers against the storm\u2019s host', 640, 140, 18, '#a8c8d8', 'center', 500);
  // mission cards
  G.buttons = [];
  MISSIONS.forEach((m, i) => {
    const x = 70 + (i % 3) * 392, y = 176 + Math.floor(i / 3) * 150;
    const locked = i + 1 > G.unlocked;
    const sel = G.missionIdx === i;
    ctx.fillStyle = locked ? 'rgba(255,255,255,0.04)' : sel ? 'rgba(122,90,29,0.85)' : 'rgba(10,32,44,0.9)';
    rr(x, y, 368, 132, 14); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd76a' : 'rgba(255,215,106,0.3)'; ctx.lineWidth = sel ? 2.5 : 1.2;
    rr(x, y, 368, 132, 14); ctx.stroke();
    text((i + 1) + '. ' + m.name, x + 20, y + 28, 19, locked ? '#6d8593' : '#ffe9bd', 'left', 700);
    const brief = m.brief.length > 46 ? m.brief.slice(0, 46) + '…' : m.brief;
    text(brief, x + 20, y + 58, 14, locked ? '#5a6d78' : '#a8c8d8', 'left', 500);
    text(locked ? '🔒 Win the previous mission' :
      'Objective: ' + ({ rout: 'Rout the host', defend: 'Defend the lantern (6 rounds)',
        survive: 'Survive 7 rounds', boss: 'Defeat the Storm Herald' })[m.objective] +
      (G.grades[i] ? '    Grade ' + G.grades[i] : ''),
      x + 20, y + 88, 14.5, locked ? '#5a6d78' : '#ffd76a', 'left', 700);
    text(m.foes.length + ' enemies · 5 keepers · initiative turns', x + 20, y + 112, 13, '#8fb8cc', 'left', 500);
    G.buttons.push({ id: 'mission' + i, x, y, w: 368, h: 132, disabled: locked });
  });
  const modes = [
    { id: 'start', label: '▶  Begin mission ' + (G.missionIdx + 1) },
    { id: 'daily', label: '☀  Daily seed' },
    { id: 'skirmish', label: '⚔  Skirmish (random)' },
  ];
  modes.forEach((b, i) => {
    const x = 190 + i * 310, y = 492;
    ctx.fillStyle = i === 0 ? '#7a5a1d' : 'rgba(10,32,44,0.9)';
    rr(x, y, 280, 48, 12); ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1.6; rr(x, y, 280, 48, 12); ctx.stroke();
    text(b.label, x + 140, y + 24, 18, '#ffe9bd', 'center', 700);
    G.buttons.push({ ...b, x, y, w: 280, h: 48 });
  });
  text('Click a mission, then Begin — or press Enter.  Arrows choose.  H: how to play.  Sound on first click.', 640, 668, 14.5, '#8fb8cc', 'center', 500);
  if (G.help) drawHelp();
}

function drawEnd() {
  drawBattle();
  ctx.fillStyle = 'rgba(4,12,17,0.72)'; ctx.fillRect(0, 0, W, H);
  const r = G.result;
  ctx.fillStyle = 'rgba(10,30,42,0.97)'; rr(340, 150, 600, 420, 18); ctx.fill();
  ctx.strokeStyle = r.win ? '#ffd76a' : '#ff7a66'; ctx.lineWidth = 2.5; rr(340, 150, 600, 420, 18); ctx.stroke();
  text(r.win ? 'THE ROAD IS OPEN' : 'THE TIDE TAKES THE ROAD', 640, 212, 34, r.win ? '#ffe9bd' : '#ffb0a0', 'center', 700);
  text(r.why, 640, 256, 17, '#d8ecf5', 'center', 500);
  if (r.win) {
    ctx.fillStyle = '#7a5a1d'; ctx.beginPath(); ctx.arc(640, 340, 46, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(640, 340, 46, 0, 6.29); ctx.stroke();
    text(r.grade, 640, 342, 52, '#ffe9bd', 'center', 700);
  }
  text('Rounds ' + r.rounds + '   ·   Enemies taken by the tide ' + r.kills +
       '   ·   Keepers fallen ' + r.fallen, 640, 424, 17, '#cfe3ee', 'center', 600);
  G.buttons = [
    { id: 'again', label: r.win ? '▶ Next mission' : '↻ Try again', x: 400, y: 462, w: 220, h: 50 },
    { id: 'title', label: '☰ Mission select', x: 660, y: 462, w: 220, h: 50 },
  ];
  G.buttons.forEach(b => {
    ctx.fillStyle = '#7a5a1d'; rr(b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1.6; rr(b.x, b.y, b.w, b.h, 12); ctx.stroke();
    text(b.label, b.x + b.w / 2, b.y + 25, 18, '#ffe9bd', 'center', 700);
  });
}

// ---------- input ----------
function canvasPos(ev) {
  const rect = cv.getBoundingClientRect();
  return { x: (ev.clientX - rect.left) * W / rect.width, y: (ev.clientY - rect.top) * H / rect.height };
}
function tileFromPos(p) {
  const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
  return (x >= 0 && y >= 0 && x < COLS && y < ROWS) ? { x, y } : null;
}
function updateForecast() {
  G.forecast = null;
  const a = G.active;
  if (!a || a.side !== 'hero' || G.busy || a.acted) return;
  const t = tileFromPos(G.mouse) || G.cursor;
  const u = unitAt(t.x, t.y);
  if (!u || u.side !== 'foe') return;
  const range = G.action === 'attack' ? a.range
    : G.action === 'move' || G.action === 'wait' ? a.range
    : (abilityOf(a, G.action) || {}).range || a.range;
  if (inRange(a, u, Math.max(range, 1))) {
    const pierce = G.action === 'pierce';
    G.forecast = 'Forecast vs ' + u.name + ': ' + hitChance(a, u, pierce) + '% to hit, ' +
      damageOf(a, u, pierce, G.action === 'flare' ? 1 : 0) + ' dmg (HP ' + u.hp + ')';
  } else if (dist(a, u) > range) {
    G.forecast = u.name + ' is out of range (' + dist(a, u) + ' > ' + range + ') — move closer.';
  }
}
function playerTileAction(tile) {
  const a = G.active;
  if (!a || a.side !== 'hero' || G.busy || G.mode !== 'battle') return;
  const target = unitAt(tile.x, tile.y);
  if (target) G.selected = target;
  // acting on a target
  if (!a.acted && G.action !== 'move' && G.action !== 'wait') {
    if (G.action === 'attack') {
      if (target && target.side === 'foe' && strike(a, target)) { a.acted = true; afterPlayerAction(); return; }
    } else {
      const ab = abilityOf(a, G.action);
      if (ab && ab.range === 0) { if (useAbility(a, G.action, a)) { afterPlayerAction(); return; } }
      else if (target || G.action === 'wave') {
        if (useAbility(a, G.action, target || tile)) { afterPlayerAction(); return; }
      }
    }
  }
  if (!a.acted && G.action === 'move' && target && target.side === 'foe' && inRange(a, target, a.range)) {
    if (strike(a, target)) { a.acted = true; afterPlayerAction(); return; }
  }
  // moving
  if (!a.moved && G.reachable.has(key(tile.x, tile.y))) {
    a.x = tile.x; a.y = tile.y; a.moved = true; sfx.move();
    burst(a.x, a.y, '#8fd0ff', 6, 45);
    G.reachable = new Map();
    if (a.acted) endActivation();
    return;
  }
  if (target && target.side === 'hero' && target !== a) {
    log(target.name + ' acts later in the turn order — ' + a.name + ' is up now.', '#8fb8cc');
  }
}
function chooseAction(id) {
  const a = G.active;
  if (!a || a.side !== 'hero' || G.busy) return;
  if (id === 'wait') { endActivation(); return; }
  G.action = id; sfx.select();
  const ab = abilityOf(a, id);
  if (ab && ab.range === 0 && !a.acted && (a.cds[id] || 0) === 0) {
    if (useAbility(a, id, a)) afterPlayerAction();
  }
}
cv.addEventListener('mousemove', ev => {
  G.mouse = canvasPos(ev);
  const t = tileFromPos(G.mouse);
  if (t && G.mode === 'battle') { G.hover = t; G.cursor = t; const u = unitAt(t.x, t.y); if (u) G.selected = u; }
  updateForecast();
});
cv.addEventListener('click', ev => {
  const p = canvasPos(ev);
  tone(1, 0.01, 'sine', 0.0001); // unlock audio on first gesture
  if (G.help) { G.help = false; return; }
  for (const b of (G.buttons || [])) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (b.disabled) return;
      handleButton(b.id);
      return;
    }
  }
  if (G.mode === 'battle') {
    const t = tileFromPos(p);
    if (t) { G.cursor = t; playerTileAction(t); updateForecast(); }
  }
});
function handleButton(id) {
  if (G.mode === 'title') {
    if (id.startsWith('mission')) { G.missionIdx = Number(id.slice(7)); sfx.select(); }
    else if (id === 'start') { srand((Date.now() % 100000) + 7); startMission(G.missionIdx); }
    else if (id === 'daily') {
      const d = new Date();
      const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
      G.seedLabel = 'daily ' + seed;
      startMission(-1, skirmishMission(seed));
    } else if (id === 'skirmish') {
      const seed = Math.floor(Math.random() * 900000) + 1000;
      startMission(-1, skirmishMission(seed));
    }
  } else if (G.mode === 'end') {
    if (id === 'again') {
      const next = G.result.win ? Math.min(G.missionIdx + 1, MISSIONS.length - 1) : G.missionIdx;
      if (G.missionIdx < 0) startMission(-1, skirmishMission(ri(1000, 999999)));
      else startMission(next);
    } else if (id === 'title') { G.mode = 'title'; }
  } else if (G.mode === 'battle') {
    chooseAction(id);
  }
}
window.addEventListener('keydown', ev => {
  const k = ev.key;
  if (k === 'h' || k === 'H') { G.help = !G.help; return; }
  if (k === 'm' || k === 'M') { G.muted = !G.muted; return; }
  if (G.help) { if (k === 'Escape') G.help = false; return; }
  if (G.mode === 'title') {
    if (k === 'ArrowRight' || k === 'd') G.missionIdx = clamp(G.missionIdx + 1, 0, Math.min(G.unlocked, MISSIONS.length) - 1);
    else if (k === 'ArrowLeft' || k === 'a') G.missionIdx = clamp(G.missionIdx - 1, 0, MISSIONS.length - 1);
    else if (k === 'ArrowDown' || k === 's') G.missionIdx = clamp(G.missionIdx + 3, 0, Math.min(G.unlocked, MISSIONS.length) - 1);
    else if (k === 'ArrowUp' || k === 'w') G.missionIdx = clamp(G.missionIdx - 3, 0, MISSIONS.length - 1);
    else if (k === 'Enter' || k === ' ') { ev.preventDefault(); handleButton('start'); }
    return;
  }
  if (G.mode === 'end') {
    if (k === 'Enter' || k === ' ') { ev.preventDefault(); handleButton('again'); }
    else if (k === 'Escape') G.mode = 'title';
    return;
  }
  if (G.mode !== 'battle') return;
  const dirs = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
                 ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] };
  if (dirs[k]) {
    ev.preventDefault();
    G.cursor.x = clamp(G.cursor.x + dirs[k][0], 0, COLS - 1);
    G.cursor.y = clamp(G.cursor.y + dirs[k][1], 0, ROWS - 1);
    const u = unitAt(G.cursor.x, G.cursor.y); if (u) G.selected = u;
    updateForecast();
  } else if (k === 'Enter') playerTileAction({ ...G.cursor });
  else if (k === ' ') { ev.preventDefault(); chooseAction('wait'); }
  else if (k === '1') chooseAction('attack');
  else if (k === '2' || k === '3') {
    const a = G.active;
    if (a && a.side === 'hero') chooseAction(CLASSES[a.kind].abilities[Number(k) - 2].id);
  } else if (k === 'Escape') { G.mode = 'title'; }
});

// ---------- main loop ----------
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts; G.time += dt;
  G.shake = Math.max(0, G.shake - dt * 14);
  if (G.bannerT > 0) G.bannerT -= dt;
  G.fx = G.fx.filter(p => (p.life -= dt) > 0);
  G.fx.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; });
  G.floats = G.floats.filter(f => (f.life -= dt) > 0);
  G.floats.forEach(f => { f.y -= 34 * dt; });
  G.units.forEach(u => { if (u.flash > 0) u.flash -= dt; });
  if (G.mode === 'title') drawTitle();
  else if (G.mode === 'end') drawEnd();
  else drawBattle();
  requestAnimationFrame(frame);
}

// ---------- screenshot staging (?shot=cover|ability|boss|victory) ----------
function stageShot(name) {
  srand(4242);
  G.muted = true;
  const finishStage = () => { G.bannerT = 0; G.busy = false;
    if (G.active) { G.active.moved = G.action !== 'move'; G.active.acted = false; } };
  if (name === 'boss') {
    startMission(5);
    // walk the company into the Herald's weather
    const spots = [[6,2],[6,4],[6,6],[7,3],[7,5]];
    G.units.filter(u => u.side === 'hero').forEach((u, i) => { u.x = spots[i][0]; u.y = spots[i][1]; });
    G.units.forEach(u => { u.hp = Math.max(8, u.hp - ri(0, 9)); });
    const herald = G.units.find(u => u.boss); herald.hp = 46; herald.shield = 0;
    G.round = 4; buildQueue();
    G.active = G.units.find(u => u.kind === 'warden'); G.selected = G.active;
    G.queue = [G.active, ...G.queue.filter(u => u !== G.active)];
    G.reachable = reachableTiles(G.active); G.action = 'move'; G.busy = false;
    G.cursor = { x: 8, y: 4 };
    G.log = [];
    log('Mara hits Gale Wraith for 9.', '#ffe2a8');
    log('The Herald calls the storm!', '#ffb0a0');
    finishStage();
  } else if (name === 'ability') {
    startMission(1);
    const spots = [[5,2],[5,4],[5,6],[6,3],[6,5]];
    G.units.filter(u => u.side === 'hero').forEach((u, i) => { u.x = spots[i][0]; u.y = spots[i][1]; });
    G.units.filter(u => u.side === 'foe').forEach((u, i) => { u.hp = Math.max(6, u.hp - i * 2); });
    const tide = G.units.find(u => u.kind === 'tidecaller');
    G.round = 3; buildQueue();
    G.active = tide; G.selected = tide;
    G.queue = [tide, ...G.queue.filter(u => u !== tide)];
    tide.moved = true; G.reachable = new Map(); G.action = 'wave'; G.busy = false;
    G.cursor = { x: 8, y: 3 };
    G.log = [];
    log('Pip roots Brine Spitter in her net.', '#c3e88d');
    log('Senn readies a Crosswave…', '#9fd0ff');
    finishStage();
  } else if (name === 'victory') {
    startMission(0);
    G.units.filter(u => u.side === 'foe').forEach(u => { u.alive = false; });
    G.kills = 5; G.round = 5;
    checkEnd();
  } else { // cover: mid-battle, move tiles + turn order on show
    startMission(0);
    const spots = [[4,2],[4,4],[4,6],[5,3],[5,5]];
    G.units.filter(u => u.side === 'hero').forEach((u, i) => { u.x = spots[i][0]; u.y = spots[i][1]; });
    const foeSpots = [[8,2],[8,6],[9,4],[7,4],[10,3]];
    G.units.filter(u => u.side === 'foe').forEach((u, i) => { u.x = foeSpots[i][0]; u.y = foeSpots[i][1]; u.hp = Math.max(7, u.hp - i * 3); });
    G.round = 2; buildQueue();
    const pip = G.units.find(u => u.kind === 'netter');
    G.active = pip; G.selected = pip;
    G.queue = [pip, ...G.queue.filter(u => u !== pip)];
    G.reachable = reachableTiles(pip); G.action = 'move'; G.busy = false;
    G.cursor = { x: 7, y: 4 };
    G.log = [];
    log('Ilya\u2019s harpoon finds the Husk for 8.', '#ffe2a8');
    log('Pip is up — blue tiles are her move.', '#c3e88d');
    finishStage();
  }
}

const params = new URLSearchParams(location.search);
if (params.get('seed')) srand(Number(params.get('seed')) || 7);
if (params.get('shot')) stageShot(params.get('shot'));
requestAnimationFrame(frame);

// hooks for automated play-testing
window.__tidebound = { G, startMission, skirmishMission, playerTileAction, chooseAction,
  reachableTiles, unitAt, MISSIONS, CLASSES, ENEMIES, checkEnd, endActivation };
