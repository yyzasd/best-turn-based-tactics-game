// main.js — game state, turn flow, input, animation, screenshot staging.
import { MAPS } from './maps.js';
import { makeUnit, gainXp, snapshotRoster } from './units.js';
import { reachableTiles, threatTiles, pathTo, tileChar, terrainAt, BOARD_X, BOARD_Y, TILE, COLS, ROWS } from './terrain.js';
import { resolveCombat, inRange, healAmount } from './combat.js';
import { planEnemyMove } from './ai.js';
import { draw, BTN } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

// Deterministic RNG so staged scenes and tests replay identically.
let seed = 20261213;
function rng() {
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const st = {
  map: MAPS[0], chapterIdx: 0, units: [], turn: 1, phase: 'player',
  selected: null, reach: null, threat: null, targets: null,
  forecastTarget: null, hoverUnit: null, cursor: { x: 1, y: 4 },
  log: [], floaters: [], banner: null, screen: 'title', hint: '',
  movedTiles: 0, origin: null, busy: false, endText: '', saved: {},
};

function loadChapter(idx, keepRoster = true) {
  st.chapterIdx = idx;
  st.map = MAPS[idx];
  st.turn = 1; st.phase = 'player'; st.selected = null;
  st.reach = st.threat = st.targets = st.forecastTarget = null;
  st.floaters = []; st.banner = null; st.busy = false;
  st.units = [];
  for (const [cls, x, y] of st.map.player) {
    const saved = keepRoster ? st.saved[cls] : null;
    const u = makeUnit(cls, 'player', x, y, idx, saved);
    if (saved && saved.dead) u.hp = 0;
    st.units.push(u);
  }
  for (const [cls, x, y] of st.map.enemy) st.units.push(makeUnit(cls, 'enemy', x, y, idx));
  st.log = [`${st.map.chapter}: ${st.map.title}`, st.map.intro, st.map.objectiveText + '.'];
  const lord = st.units.find(u => u.cls === 'lord');
  if (lord) st.cursor = { x: lord.x, y: lord.y };
}

function unitAt(x, y) { return st.units.find(u => u.hp > 0 && u.x === x && u.y === y); }
function living(side) { return st.units.filter(u => u.side === side && u.hp > 0); }

function showBanner(text, sub, color, ms = 1300) {
  st.banner = { text, sub, color };
  return sleep(ms).then(() => { st.banner = null; });
}
function floater(u, text, color, big = false) {
  st.floaters.push({ x: u.x, y: u.y, text, color, big, t: 0 });
}

function select(u) {
  st.selected = u; st.forecastTarget = null; st.targets = null;
  st.origin = { x: u.x, y: u.y }; st.movedTiles = 0;
  const { tiles, prev } = reachableTiles(st.map, u, st.units);
  st.reach = tiles; st.prev = prev;
  st.threat = threatTiles(st.map, u, st.units);
  st.hint = u.healer ? 'Move, then click a wounded ally to heal'
    : 'Blue = move · red fringe = attack range · click a tile';
  sfx.select();
}
function deselect() {
  st.selected = null; st.reach = st.threat = st.targets = st.forecastTarget = null;
  st.hint = '';
}

async function animateMove(u, path) {
  sfx.move();
  for (const step of path) {
    const sx = u.px, sy = u.py, t0 = performance.now();
    await new Promise(done => {
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / 150);
        u.px = sx + (step.x - sx) * k;
        u.py = sy + (step.y - sy) * k - Math.sin(k * Math.PI) * 0.12;
        if (k < 1) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
    u.x = step.x; u.y = step.y; u.px = step.x; u.py = step.y;
  }
}

function targetsFrom(u) {
  if (u.healer) {
    return st.units.filter(v => v.side === 'player' && v.hp > 0 && v.hp < v.maxHp
      && Math.abs(v.x - u.x) + Math.abs(v.y - u.y) <= 1);
  }
  return living('enemy').filter(v => inRange(u, v));
}

async function moveSelectedTo(x, y) {
  const u = st.selected;
  const dest = st.reach.get(x + ',' + y);
  if (!dest) return;
  st.busy = true;
  const path = pathTo(st.prev, u, x, y);
  st.movedTiles = dest.cost;
  st.reach = null; st.threat = null;
  await animateMove(u, path);
  u.moved = true;
  st.targets = targetsFrom(u);
  st.hint = st.targets.length
    ? (u.healer ? 'Click a glowing ally to heal, or Wait (W)' : 'Click a bracketed enemy for the forecast, or Wait (W)')
    : 'No target in range — Wait (W) to finish, Esc to undo the move';
  st.busy = false;
  if (checkSeize(u)) return;
}

async function playCombat(attacker, defender, movedTiles) {
  const before = new Map(st.units.map(u => [u.id, u.hp]));
  const events = resolveCombat(st.map, attacker, defender, rng, movedTiles);
  for (const ev of events) {
    const a = ev.from, d = ev.to;
    // lunge toward the target and back
    const dx = Math.sign(d.x - a.x) * 0.35, dy = Math.sign(d.y - a.y) * 0.35;
    sfx.swing();
    a.px = a.x + dx; a.py = a.y + dy;
    await sleep(170);
    a.px = a.x; a.py = a.y;
    if (ev.type === 'miss') {
      sfx.miss(); floater(d, 'MISS', '#cfe3f5');
      st.log.push(`${a.name} missed ${d.name} (${ev.why}).`);
    } else {
      d.flash = 1;
      if (ev.type === 'crit') { sfx.crit(); floater(d, `CRIT ${ev.dmg}!`, '#ffd76a', true); }
      else { sfx.hit(); floater(d, `-${ev.dmg}`, '#ff8a70', ev.dmg >= 10); }
      st.log.push(`${a.name} hit ${d.name} for ${ev.dmg}${ev.type === 'crit' ? ' (critical!)' : ''}.`);
      if (ev.died) {
        sfx.death(); d.ghost = 1.1;
        floater(d, 'FALLEN', '#ffffff', true);
        st.log.push(d.side === 'player'
          ? `${d.name} has fallen — permadeath. There is no coming back.`
          : `${d.name} the ${d.label} is defeated!`);
      }
    }
    await sleep(430);
  }
  // XP: damage dealt, a kill, and surviving a counter all teach.
  const dealt = (before.get(defender.id) ?? defender.hp) - defender.hp;
  const levelBefore = attacker.level;
  if (attacker.side === 'player') {
    gainXp(attacker, dealt > 0 ? 18 + dealt : 6, st.log);
    if (defender.hp <= 0) gainXp(attacker, 45, st.log);
    if (attacker.level > levelBefore) { sfx.level(); floater(attacker, 'LEVEL UP!', '#7dff9a', true); }
  }
  if (defender.side === 'player' && defender.hp > 0 && dealt > 0) gainXp(defender, 10, st.log);
}

function checkSeize(u) {
  if (st.map.objective === 'seize' && u.cls === 'lord' && tileChar(st.map, u.x, u.y) === 'S') {
    finishChapter(true, 'Maren seized the throne of the Ember Keep.');
    return true;
  }
  return false;
}

function checkEnd() {
  const lord = st.units.find(u => u.cls === 'lord');
  if (!lord || lord.hp <= 0) { finishChapter(false, 'Maren has fallen. The banner falls with her.'); return true; }
  if (living('player').length === 0) { finishChapter(false, 'Your whole company has fallen.'); return true; }
  if (living('enemy').length === 0) {
    finishChapter(true, st.map.objective === 'survive' ? 'Routed before dawn — the gate stands.' : 'Every enemy defeated. The field is yours.');
    return true;
  }
  return false;
}

function finishChapter(won, text) {
  st.saved = snapshotRoster(st.units);
  st.endText = text;
  deselect();
  if (!won) { st.screen = 'lose'; sfx.lose(); return; }
  sfx.win();
  st.screen = st.chapterIdx >= MAPS.length - 1 ? 'campaign' : 'win';
  if (st.screen === 'campaign') st.endText = text + ' Dawn breaks over a free Bannerfall.';
}

async function finishUnit(u) {
  u.acted = true;
  deselect();
  if (checkSeize(u) || checkEnd()) return;
  if (st.phase === 'player' && living('player').every(p => p.acted)) {
    st.log.push('Everyone has acted — enemy phase.');
    await enemyPhase();
  }
}

async function enemyPhase() {
  if (st.screen !== 'play') return;
  st.phase = 'enemy'; st.busy = true; deselect();
  sfx.phase(true);
  await showBanner('ENEMY PHASE', `Turn ${st.turn} — ${st.map.title}`, '#a83232', 1050);
  for (const u of living('enemy')) {
    if (st.screen !== 'play') break;
    const plan = planEnemyMove(st.map, u, st.units);
    const path = pathTo(plan.prev, u, plan.dest.x, plan.dest.y);
    if (path.length) await animateMove(u, path);
    await sleep(140);
    if (plan.target && plan.target.hp > 0 && inRange(u, plan.target)) {
      await playCombat(u, plan.target, plan.dest.cost || 0);
      if (checkEnd()) { st.busy = false; return; }
    }
    u.acted = true;
  }
  // new player turn: fort healing, reinforcements, survive clock
  st.turn += 1;
  if (st.map.objective === 'survive' && st.turn > st.map.surviveTurns) {
    st.busy = false;
    finishChapter(true, 'Dawn! The gate held through the night.');
    return;
  }
  for (const r of st.map.reinforcements || []) {
    if (r.turn === st.turn) {
      for (const [cls, x, y] of r.units) if (!unitAt(x, y)) st.units.push(makeUnit(cls, 'enemy', x, y, st.chapterIdx));
      st.log.push('Enemy reinforcements arrive from the dark!');
      floater({ x: 6, y: 8 }, 'REINFORCEMENTS!', '#ff8a70', true);
    }
  }
  for (const u of st.units) {
    u.acted = false; u.moved = false;
    if (u.hp > 0) {
      const heal = terrainAt(st.map, u.x, u.y).heal;
      if (heal && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + heal);
        floater(u, `+${heal}`, '#7dff9a');
      }
    }
  }
  st.phase = 'player'; st.busy = false;
  sfx.phase(false);
  await showBanner('PLAYER PHASE', `Turn ${st.turn} — ${st.map.objectiveText}`, '#2a7f9e', 950);
}

async function confirmAttack() {
  const a = st.selected, d = st.forecastTarget;
  if (!a || !d || st.busy) return;
  st.busy = true; st.forecastTarget = null; st.targets = null;
  await playCombat(a, d, st.movedTiles);
  st.busy = false;
  await finishUnit(a);
}

async function doHeal(target) {
  const healer = st.selected;
  st.busy = true; st.targets = null;
  const amount = Math.min(healAmount(healer), target.maxHp - target.hp);
  target.hp += amount;
  sfx.heal(); floater(target, `+${amount}`, '#7dff9a', true);
  st.log.push(`${healer.name} mended ${target.name} for ${amount} HP.`);
  gainXp(healer, 22, st.log);
  await sleep(450);
  st.busy = false;
  await finishUnit(healer);
}

async function waitUnit() {
  const u = st.selected;
  if (!u || st.busy) return;
  st.log.push(`${u.name} waits on ${terrainAt(st.map, u.x, u.y).name}.`);
  await finishUnit(u);
}

function undoMove() {
  const u = st.selected;
  if (!u || !st.origin || st.forecastTarget) { st.forecastTarget = null; return; }
  u.x = st.origin.x; u.y = st.origin.y; u.px = u.x; u.py = u.y; u.moved = false;
  select(u);
}

async function clickTile(x, y) {
  if (st.busy || st.phase !== 'player' || st.screen !== 'play') return;
  st.cursor = { x, y };
  const clicked = unitAt(x, y);
  if (st.forecastTarget) {
    if (clicked === st.forecastTarget) return confirmAttack();
    st.forecastTarget = null; return;
  }
  if (st.selected && st.targets && clicked && st.targets.includes(clicked)) {
    if (st.selected.healer) return doHeal(clicked);
    st.forecastTarget = clicked; sfx.select(); return;
  }
  if (st.selected && st.reach && st.reach.has(x + ',' + y) && !clicked) {
    return moveSelectedTo(x, y);
  }
  if (st.selected && clicked === st.selected && !st.selected.moved) {
    // clicking yourself = stay put and act from here
    st.reach = null; st.threat = null; st.movedTiles = 0;
    st.targets = targetsFrom(st.selected);
    st.hint = st.targets.length ? 'Click a bracketed target, or Wait (W)' : 'Wait (W) to finish, Esc to reselect';
    return;
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) return select(clicked);
  if (clicked) { st.hoverUnit = clicked; return; }
  deselect();
}

function advanceScreen() {
  if (st.screen === 'title') {
    st.screen = 'play'; sfx.phase(false);
    showBanner('PLAYER PHASE', `${st.map.chapter} — ${st.map.objectiveText}`, '#2a7f9e', 1100);
  } else if (st.screen === 'win') {
    loadChapter(st.chapterIdx + 1); st.screen = 'play';
    showBanner(st.map.chapter.toUpperCase(), st.map.objectiveText, '#2a7f9e', 1200);
  } else if (st.screen === 'lose') {
    loadChapter(st.chapterIdx); st.screen = 'play';
  } else if (st.screen === 'campaign') {
    st.saved = {}; loadChapter(0, false); st.screen = 'title';
  }
}

function hitButton(b, mx, my) { return mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h; }

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * 1280 / r.width;
  const my = (e.clientY - r.top) * 800 / r.height;
  if (st.screen === 'help') { st.screen = 'play'; return; }
  if (st.screen !== 'play') { advanceScreen(); return; }
  if (st.forecastTarget && hitButton(BTN.strike, mx, my)) return confirmAttack();
  if (hitButton(BTN.help, mx, my)) { st.screen = 'help'; return; }
  if (hitButton(BTN.end, mx, my) && !st.busy && st.phase === 'player') {
    deselect(); enemyPhase(); return;
  }
  if (hitButton(BTN.action, mx, my)) return waitUnit();
  const x = Math.floor((mx - BOARD_X) / TILE), y = Math.floor((my - BOARD_Y) / TILE);
  if (x >= 0 && y >= 0 && x < COLS && y < ROWS) clickTile(x, y);
});
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * 1280 / r.width;
  const my = (e.clientY - r.top) * 800 / r.height;
  const x = Math.floor((mx - BOARD_X) / TILE), y = Math.floor((my - BOARD_Y) / TILE);
  if (x >= 0 && y >= 0 && x < COLS && y < ROWS) {
    st.cursor = { x, y };
    st.hoverUnit = unitAt(x, y) || null;
  }
});
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (st.screen === 'help') { if (k === 'h' || k === 'escape') st.screen = 'play'; return; }
  if (st.screen !== 'play') { if (k === 'enter' || k === ' ') advanceScreen(); return; }
  if (k === 'h') { st.screen = 'help'; return; }
  if (k === 'escape') { undoMove(); return; }
  if (k === 'e' && !st.busy && st.phase === 'player') { deselect(); enemyPhase(); return; }
  if (k === 'w') return waitUnit();
  if (k === 'enter') {
    if (st.forecastTarget) return confirmAttack();
    return clickTile(st.cursor.x, st.cursor.y);
  }
  if (k === 'tab') {
    e.preventDefault();
    const ready = living('player').filter(u => !u.acted);
    if (!ready.length) return;
    const i = ready.indexOf(st.selected);
    const next = ready[(i + 1) % ready.length];
    st.cursor = { x: next.x, y: next.y };
    if (!st.selected || !st.selected.moved) select(next);
    return;
  }
  const dirs = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
  if (dirs[k]) {
    e.preventDefault();
    st.cursor.x = Math.max(0, Math.min(COLS - 1, st.cursor.x + dirs[k][0]));
    st.cursor.y = Math.max(0, Math.min(ROWS - 1, st.cursor.y + dirs[k][1]));
    st.hoverUnit = unitAt(st.cursor.x, st.cursor.y) || null;
  }
});

// ---- staged scenes for screenshots (?shot=cover|battle|forecast|title)
function place(cls, side, x, y, hp) {
  const u = st.units.find(v => v.cls === cls && v.side === side && !v.staged);
  if (!u) return null;
  u.staged = true; u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp) u.hp = hp;
  return u;
}
function stageShot(name) {
  if (name === 'cover') {
    loadChapter(0); st.screen = 'play'; st.turn = 3;
    place('lord', 'player', 6, 4, 21); place('knight', 'player', 7, 4, 26);
    place('archer', 'player', 6, 6, 20); place('cleric', 'player', 5, 5, 19);
    place('mage', 'player', 6, 2, 15);
    const lancer = place('lancer', 'player', 8, 3, 22); lancer.level = 3;
    place('brute', 'enemy', 9, 3, 19); place('knight', 'enemy', 10, 4, 24);
    place('archer', 'enemy', 11, 2, 20); place('mage', 'enemy', 11, 5, 18);
    place('lancer', 'enemy', 10, 6, 21); place('brute', 'enemy', 12, 4, 28);
    st.units.find(u => u.cls === 'knight' && u.side === 'player').acted = true;
    st.log = ['Wren shot the enemy archer for 7.', 'Bram holds the bridgehead in the forest.',
      'Cass charges across the bridge — forecast ready!'];
    select(lancer);
    st.movedTiles = 5;
    st.targets = targetsFrom(lancer);
    st.forecastTarget = st.units.find(u => u.cls === 'brute' && u.side === 'enemy' && u.x === 9);
    st.cursor = { x: 9, y: 3 };
  } else if (name === 'battle') {
    loadChapter(1); st.screen = 'play'; st.turn = 4;
    st.saved = {};
    place('lord', 'player', 6, 6, 24); place('knight', 'player', 6, 5, 27);
    place('archer', 'player', 5, 7, 18); place('cleric', 'player', 7, 7, 19);
    place('lancer', 'player', 8, 6, 22); place('mage', 'player', 8, 7, 16);
    const sky = place('skyrider', 'player', 4, 2, 21); sky.level = 4;
    place('boss', 'enemy', 7, 1, 31); place('knight', 'enemy', 6, 2, 28);
    place('knight', 'enemy', 8, 2, 25); place('archer', 'enemy', 5, 3, 20);
    place('mage', 'enemy', 9, 3, 18); place('lancer', 'enemy', 7, 4, 20);
    place('brute', 'enemy', 4, 5, 26); place('archer', 'enemy', 10, 5, 17);
    st.log = ['Pell soars over the peaks toward the keep.', 'The Warlord guards the throne.',
      'Blue tiles: Pell can land anywhere — even on a peak.'];
    select(sky);
    st.cursor = { x: 4, y: 2 };
  } else if (name === 'forecast') {
    loadChapter(2); st.screen = 'play'; st.turn = 4;
    place('lord', 'player', 6, 2, 19); place('knight', 'player', 6, 4, 22);
    place('archer', 'player', 5, 3, 20); place('cleric', 'player', 7, 1, 19);
    place('lancer', 'player', 8, 4, 17);
    const mage = place('mage', 'player', 7, 4, 14); mage.level = 5;
    place('skyrider', 'player', 9, 2, 21);
    place('boss', 'enemy', 7, 6, 26); place('brute', 'enemy', 5, 6, 20);
    place('lancer', 'enemy', 8, 6, 18); place('archer', 'enemy', 10, 7, 20);
    place('mage', 'enemy', 4, 7, 15); place('knight', 'enemy', 9, 7, 24);
    place('brute', 'enemy', 3, 7, 28); place('lancer', 'enemy', 11, 6, 21);
    st.log = ['Turn 4 of 6 — dawn is coming.', 'Odile’s ember tome melts the Warlord’s armour.',
      'Forecast: check the counter before you commit.'];
    select(mage);
    st.targets = targetsFrom(mage);
    st.forecastTarget = st.units.find(u => u.cls === 'boss');
    st.cursor = { x: 7, y: 6 };
  } else if (name === 'title') {
    loadChapter(0); st.screen = 'title';
  }
}

loadChapter(0, false);
if (shot) {
  // Screenshot staging: fill the 1280x800 frame with the game itself.
  document.getElementById('status').style.display = 'none';
  document.getElementById('wrap').style.padding = '0';
  canvas.style.width = '1280px'; canvas.style.border = 'none'; canvas.style.borderRadius = '0';
  stageShot(shot);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const f of st.floaters) f.t += dt;
  st.floaters = st.floaters.filter(f => f.t < 1.15);
  for (const u of st.units) {
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.4);
    if (u.ghost > 0) u.ghost = Math.max(0, u.ghost - dt);
  }
  draw(ctx, st, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
