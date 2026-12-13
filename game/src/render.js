// render.js — canvas art: terrain, unit silhouettes, overlays, panels.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, TERRAIN, key } from './terrain.js';
import { forecast } from './combat.js';

export const BTN = {
  end:    { x: 852, y: 712, w: 150, h: 44, label: 'End Turn  (E)' },
  help:   { x: 1014, y: 712, w: 110, h: 44, label: 'Help  (H)' },
  action: { x: 1136, y: 712, w: 120, h: 44, label: 'Wait  (W)' },
  strike: { x: 852, y: 640, w: 404, h: 52, label: 'STRIKE!  (Enter)' },
};
const SIDE_X = 836, SIDE_W = 420;
const hash = (x, y, s = 0) => ((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) % 1000 / 1000;

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, color, align = 'left', bold = false, font = 'Georgia') {
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  c.font = `${bold ? 'bold ' : ''}${size}px ${font}, serif`;
  c.fillText(s, x, y);
}

function drawTerrain(c, map, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = map.rows[y][x];
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    const even = (x + y) % 2 === 0;
    let base = even ? '#7fa653' : '#759c4b';
    if (ch === 'W') base = even ? '#3d7ea6' : '#37759c';
    if (ch === 'R' || ch === 'B') base = even ? '#c2a878' : '#b89e6e';
    if (ch === 'T' || ch === 'S' || ch === 'G') base = even ? '#9a958c' : '#8f8a81';
    if (ch === 'M') base = even ? '#8d8fa3' : '#82849a';
    if (ch === 'H') base = even ? '#a8a15e' : '#9d9556';
    c.fillStyle = base; c.fillRect(px, py, TILE, TILE);
    c.strokeStyle = 'rgba(30,45,25,.35)'; c.lineWidth = 1;
    c.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
    // grass flecks
    if (ch === '.' || ch === 'F' || ch === 'H') {
      c.strokeStyle = 'rgba(46,84,34,.55)'; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const gx = px + 8 + hash(x, y, i) * 40, gy = py + 34 + hash(y, x, i) * 16;
        c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx - 3, gy - 8);
        c.moveTo(gx + 4, gy); c.lineTo(gx + 6, gy - 9); c.stroke();
      }
    }
    if (ch === 'W') {
      c.strokeStyle = 'rgba(220,240,255,.75)'; c.lineWidth = 2.5;
      for (let i = 0; i < 2; i++) {
        const wy = py + 16 + i * 24 + Math.sin(time / 500 + x + i) * 2;
        c.beginPath();
        for (let s = 0; s <= 4; s++) c.lineTo(px + 6 + s * 11, wy + Math.sin(s * 1.7 + time / 400) * 3);
        c.stroke();
      }
    }
    if (ch === 'B') {
      c.fillStyle = '#8a6a44';
      for (let i = 0; i < 4; i++) c.fillRect(px + 3, py + 6 + i * 13, TILE - 6, 8);
      c.fillStyle = '#6e5436'; c.fillRect(px + 3, py, 6, TILE); c.fillRect(px + TILE - 9, py, 6, TILE);
    }
    if (ch === 'R') {
      c.fillStyle = 'rgba(120,95,60,.5)';
      for (let i = 0; i < 4; i++) c.beginPath(),
        c.ellipse(px + 10 + hash(x, y, i) * 36, py + 10 + hash(y, x, i + 4) * 36, 5, 3, 0, 0, 7), c.fill();
    }
    if (ch === 'F') {
      for (const [ox, oy, s] of [[16, 34, 1], [38, 28, .8], [27, 44, .65]]) {
        c.fillStyle = '#5d4630'; c.fillRect(px + ox - 3, py + oy, 6, 10);
        c.fillStyle = '#2e6b34';
        c.beginPath(); c.moveTo(px + ox, py + oy - 30 * s);
        c.lineTo(px + ox - 15 * s, py + oy + 4); c.lineTo(px + ox + 15 * s, py + oy + 4); c.closePath(); c.fill();
        c.fillStyle = '#3c8543';
        c.beginPath(); c.moveTo(px + ox, py + oy - 30 * s);
        c.lineTo(px + ox - 9 * s, py + oy - 4); c.lineTo(px + ox + 9 * s, py + oy - 4); c.closePath(); c.fill();
      }
    }
    if (ch === 'H') {
      c.fillStyle = '#8a7f45';
      c.beginPath(); c.moveTo(px + 6, py + 46); c.quadraticCurveTo(px + 28, py + 8, px + 50, py + 46); c.closePath(); c.fill();
      c.fillStyle = '#b5a862';
      c.beginPath(); c.moveTo(px + 16, py + 46); c.quadraticCurveTo(px + 30, py + 18, px + 44, py + 46); c.closePath(); c.fill();
    }
    if (ch === 'M') {
      c.fillStyle = '#6d6f85';
      c.beginPath(); c.moveTo(px + 2, py + 52); c.lineTo(px + 28, py + 4); c.lineTo(px + 54, py + 52); c.closePath(); c.fill();
      c.fillStyle = '#eef2f7';
      c.beginPath(); c.moveTo(px + 19, py + 20); c.lineTo(px + 28, py + 4); c.lineTo(px + 37, py + 20);
      c.lineTo(px + 31, py + 16); c.lineTo(px + 28, py + 21); c.lineTo(px + 24, py + 16); c.closePath(); c.fill();
    }
    if (ch === 'T' || ch === 'G' || ch === 'S') {
      c.fillStyle = '#7c766c'; c.fillRect(px + 6, py + 14, TILE - 12, TILE - 14);
      c.fillStyle = '#98928a';
      for (let i = 0; i < 4; i++) c.fillRect(px + 6 + i * 12, py + 6, 8, 12);
      c.fillStyle = '#5c574f'; c.fillRect(px + 22, py + 30, 12, 26);
      c.strokeStyle = 'rgba(40,38,34,.5)'; c.strokeRect(px + 6.5, py + 14.5, TILE - 13, TILE - 15);
      if (ch === 'S') { // throne + banner
        c.fillStyle = '#b03a3a'; c.fillRect(px + 24, py - 2, 4, 26);
        c.beginPath(); c.moveTo(px + 28, py - 2); c.lineTo(px + 46, py + 4); c.lineTo(px + 28, py + 11); c.closePath(); c.fill();
        text(c, '★', px + 28, py + 38, 18, '#ffd76a', 'center', true);
      }
      if (ch === 'G') text(c, '⚑', px + 28, py + 38, 18, '#ffd76a', 'center', true);
    }
  }
}

function drawOverlays(c, st, time) {
  const pulse = 0.16 + 0.07 * Math.sin(time / 260);
  if (st.threat && st.selected) {
    c.fillStyle = 'rgba(220,60,50,.34)';
    for (const k of st.threat) {
      if (st.reach && st.reach.has(k)) continue;
      const [x, y] = k.split(',').map(Number);
      c.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (st.reach) {
    for (const t of st.reach.values()) {
      c.fillStyle = `rgba(70,150,255,${pulse * 0.75})`;
      c.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
      c.strokeStyle = 'rgba(190,225,255,.45)'; c.lineWidth = 1.5;
      c.strokeRect(BOARD_X + t.x * TILE + 3, BOARD_Y + t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (st.targets) {
    for (const u of st.targets) {
      const px = BOARD_X + u.x * TILE, py = BOARD_Y + u.y * TILE;
      c.strokeStyle = u.side === 'player' ? '#7dff9a' : '#ff5040';
      c.lineWidth = 4;
      const L = 14;
      for (const [cx, cy, sx, sy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
        c.beginPath(); c.moveTo(cx + sx * 3, cy + sy * (3 + L)); c.lineTo(cx + sx * 3, cy + sy * 3);
        c.lineTo(cx + sx * (3 + L), cy + sy * 3); c.stroke();
      }
    }
  }
  if (st.cursor) {
    const px = BOARD_X + st.cursor.x * TILE, py = BOARD_Y + st.cursor.y * TILE;
    c.strokeStyle = '#ffe27a'; c.lineWidth = 3;
    c.setLineDash([8, 5]); c.lineDashOffset = -time / 40;
    c.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    c.setLineDash([]);
  }
}

// Distinct silhouette per class, drawn from shapes — no external art.
function drawUnit(c, u, time) {
  const cx = BOARD_X + u.px * TILE + TILE / 2;
  const bob = u.hp > 0 && !u.acted ? Math.sin(time / 420 + u.id * 1.7) * 1.6 : 0;
  const cy = BOARD_Y + u.py * TILE + TILE / 2 + 4 + bob;
  const foe = u.side === 'enemy';
  const main = foe ? '#a83232' : '#2a7f9e';
  const dark = foe ? '#6e1f24' : '#1c5872';
  const trim = foe ? '#e8b04b' : '#ffd76a';
  const skin = '#f0c8a0';
  c.save();
  if (u.ghost > 0) c.globalAlpha = Math.min(1, u.ghost);
  else if (u.acted && u.side === 'player') c.globalAlpha = 0.55;
  // shadow + team ring
  c.fillStyle = 'rgba(0,0,0,.3)';
  c.beginPath(); c.ellipse(cx, cy + 21, 17, 6, 0, 0, 7); c.fill();
  c.strokeStyle = foe ? '#ff6a55' : '#54d8ff'; c.lineWidth = 3;
  c.beginPath(); c.ellipse(cx, cy + 20, 18, 7, 0, 0, 7); c.stroke();

  const body = (w, h, color) => { c.fillStyle = color; rr(c, cx - w / 2, cy - h / 2 + 4, w, h, 7); c.fill(); };
  const head = (r = 8) => { c.fillStyle = skin; c.beginPath(); c.arc(cx, cy - 16, r, 0, 7); c.fill(); };
  const weaponLine = (x1, y1, x2, y2, color, w = 4) => {
    c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx + x1, cy + y1); c.lineTo(cx + x2, cy + y2); c.stroke();
  };

  if (u.cls === 'lancer' || u.cls === 'skyrider') {
    // mount: horse / winged horse
    if (u.cls === 'skyrider') {
      c.fillStyle = foe ? '#7a4a6e' : '#dfe9f2';
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(cx + s * 6, cy - 8);
        c.quadraticCurveTo(cx + s * 30, cy - 30 - Math.sin(time / 300) * 3, cx + s * 26, cy - 2);
        c.quadraticCurveTo(cx + s * 16, cy - 6, cx + s * 6, cy + 2); c.closePath(); c.fill();
      }
    }
    c.fillStyle = foe ? '#5c4038' : '#8a6844';
    c.beginPath(); c.ellipse(cx, cy + 10, 19, 10, 0, 0, 7); c.fill();      // barrel
    c.beginPath(); c.ellipse(cx + 17, cy + 1, 8, 6, -0.6, 0, 7); c.fill();  // horse head
    c.fillRect(cx - 15, cy + 14, 5, 10); c.fillRect(cx + 10, cy + 14, 5, 10);
    c.strokeStyle = '#3d2c20'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(cx - 18, cy + 6); c.quadraticCurveTo(cx - 26, cy + 14, cx - 22, cy + 22); c.stroke();
    body(16, 20, main); head(7.5);
    c.fillStyle = trim; c.fillRect(cx - 8, cy - 24, 16, 5);                // circlet
    weaponLine(10, 2, 30, -22, '#d8dee6', 4);                              // lance
    c.fillStyle = main;
    c.beginPath(); c.moveTo(cx + 22, cy - 14); c.lineTo(cx + 32, cy - 10); c.lineTo(cx + 22, cy - 5); c.closePath(); c.fill();
  } else if (u.cls === 'knight' || u.cls === 'boss') {
    body(26, 30, '#aeb9c6');
    c.fillStyle = main; c.fillRect(cx - 13, cy - 6, 26, 8);               // sash
    head(8);
    c.fillStyle = '#8d99ab'; c.beginPath(); c.arc(cx, cy - 17, 9.5, Math.PI, 0); c.fill();
    c.fillRect(cx - 9.5, cy - 17, 19, 4);
    c.fillStyle = foe ? '#e8b04b' : '#e05252';                            // plume / crown
    if (u.boss) { for (let i = -1; i <= 1; i++) c.fillRect(cx + i * 7 - 2.5, cy - 33, 5, 9); c.fillRect(cx - 10, cy - 26, 20, 4); }
    else { c.beginPath(); c.ellipse(cx, cy - 29, 5, 8, 0.4, 0, 7); c.fill(); }
    c.fillStyle = dark; rr(c, cx - 24, cy - 8, 15, 24, 5); c.fill();       // shield
    c.strokeStyle = trim; c.lineWidth = 2.5; rr(c, cx - 24, cy - 8, 15, 24, 5); c.stroke();
    text(c, foe ? '✦' : '♜', cx - 16.5, cy + 4, 13, trim, 'center', true);
    weaponLine(13, 4, 26, -18, '#e6ecf4', 5);
  } else if (u.cls === 'archer') {
    body(18, 26, foe ? '#7a3b4a' : '#3f7a4a'); head();
    c.fillStyle = foe ? '#4a2430' : '#2c5a36';
    c.beginPath(); c.moveTo(cx - 10, cy - 18); c.quadraticCurveTo(cx, cy - 32, cx + 10, cy - 18);
    c.quadraticCurveTo(cx, cy - 13, cx - 10, cy - 18); c.fill();          // hood
    c.strokeStyle = '#7a5230'; c.lineWidth = 4;
    c.beginPath(); c.arc(cx + 15, cy - 2, 17, -1.25, 1.25); c.stroke();    // bow
    c.strokeStyle = '#eee'; c.lineWidth = 1.5;
    const bx = cx + 15 + Math.cos(1.25) * 17, by = cy - 2 + Math.sin(1.25) * 17;
    c.beginPath(); c.moveTo(bx, cy - 2 - Math.sin(1.25) * 17); c.lineTo(cx + 12, cy - 2); c.lineTo(bx, by); c.stroke();
    weaponLine(12, -2, 30, -2, '#d8c9a0', 2.5);                            // arrow
  } else if (u.cls === 'mage') {
    c.fillStyle = foe ? '#5e2a6e' : '#4a3a8c';
    c.beginPath(); c.moveTo(cx - 14, cy + 20); c.lineTo(cx - 7, cy - 8); c.lineTo(cx + 7, cy - 8);
    c.lineTo(cx + 14, cy + 20); c.closePath(); c.fill();                   // robe
    head();
    c.fillStyle = foe ? '#3d1c4a' : '#33265e';
    c.beginPath(); c.moveTo(cx - 13, cy - 19); c.lineTo(cx + 3, cy - 40); c.lineTo(cx + 13, cy - 19); c.closePath(); c.fill();
    c.fillRect(cx - 15, cy - 21, 30, 4.5);                                 // hat brim
    text(c, '✦', cx - 1, cy - 28, 11, '#ffd76a', 'center', true);
    weaponLine(11, 14, 17, -20, '#7a5230', 4);                             // staff
    const glow = 0.6 + 0.4 * Math.sin(time / 200 + u.id);
    c.fillStyle = `rgba(255,150,60,${glow})`;
    c.beginPath(); c.arc(cx + 17, cy - 24, 6.5, 0, 7); c.fill();
    c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(cx + 17, cy - 24, 3, 0, 7); c.fill();
  } else if (u.cls === 'cleric') {
    c.fillStyle = '#f2ead8';
    c.beginPath(); c.moveTo(cx - 14, cy + 20); c.lineTo(cx - 7, cy - 8); c.lineTo(cx + 7, cy - 8);
    c.lineTo(cx + 14, cy + 20); c.closePath(); c.fill();
    c.fillStyle = '#3f9e6e'; c.fillRect(cx - 8, cy + 2, 16, 5);
    head();
    c.fillStyle = '#e8dcc0'; c.beginPath(); c.arc(cx, cy - 17, 10, Math.PI * 0.95, Math.PI * 2.05); c.fill();
    weaponLine(11, 16, 15, -18, '#a8843c', 4);
    c.fillStyle = '#ffd76a';
    c.fillRect(cx + 11.5, cy - 27, 7, 3.5); c.fillRect(cx + 13.25, cy - 30.5, 3.5, 10.5); // cross
    text(c, '✚', cx, cy + 12, 13, '#3f9e6e', 'center', true);
  } else if (u.cls === 'brute') {
    body(28, 30, foe ? '#7a3b2e' : '#6e5a3a'); head(9);
    c.fillStyle = '#3a2c22'; c.fillRect(cx - 10, cy - 27, 20, 7);          // wild hair band
    c.fillStyle = skin; c.beginPath(); c.arc(cx - 16, cy + 2, 7, 0, 7); c.arc(cx + 16, cy + 2, 7, 0, 7); c.fill();
    weaponLine(16, 0, 27, -20, '#7a5230', 5);
    c.fillStyle = '#5c5c66'; rr(c, cx + 19, cy - 32, 16, 14, 3); c.fill(); // maul head
  } else { // lord
    body(20, 28, main);
    c.fillStyle = dark;
    c.beginPath(); c.moveTo(cx - 10, cy - 6); c.lineTo(cx - 19, cy + 20); c.lineTo(cx - 6, cy + 20); c.closePath(); c.fill(); // cape
    head();
    c.fillStyle = '#5c3a26'; c.beginPath(); c.arc(cx, cy - 18, 8.5, Math.PI, 0); c.fill(); // hair
    c.fillStyle = trim; c.fillRect(cx - 8, cy - 25, 16, 4.5);
    text(c, '★', cx, cy - 23, 10, '#7a5a10', 'center', true);
    c.fillStyle = trim; c.fillRect(cx - 10, cy + 4, 20, 4);                // belt
    weaponLine(11, 4, 27, -16, '#f2f6fc', 5);                              // oathblade
    c.fillStyle = '#ffd76a'; c.beginPath(); c.arc(cx + 11, cy + 4, 3.5, 0, 7); c.fill();
  }
  if (u.flash > 0) {
    c.globalAlpha = Math.min(0.75, u.flash);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(cx, cy - 4, 24, 0, 7); c.fill();
    c.globalAlpha = 1;
  }
  c.restore();
  // HP bar + level pip
  const bw = 44, bx = cx - bw / 2, by = BOARD_Y + u.py * TILE + TILE - 9;
  c.fillStyle = 'rgba(10,14,20,.8)'; rr(c, bx - 1, by - 1, bw + 2, 8, 3); c.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  c.fillStyle = frac > 0.5 ? '#57d95e' : frac > 0.25 ? '#ffb84d' : '#ff5040';
  if (frac > 0) { rr(c, bx, by, bw * frac, 6, 3); c.fill(); }
  text(c, `${u.hp}`, cx, by + 3.5, 10, '#ffffff', 'center', true, 'Verdana');
  c.fillStyle = foe ? '#6e1f24' : '#14425c';
  c.beginPath(); c.arc(BOARD_X + u.px * TILE + 11, BOARD_Y + u.py * TILE + 11, 9, 0, 7); c.fill();
  c.strokeStyle = trim; c.lineWidth = 1.5; c.stroke();
  text(c, `${u.level}`, BOARD_X + u.px * TILE + 11, BOARD_Y + u.py * TILE + 11.5, 11, '#fff', 'center', true, 'Verdana');
}

function panel(c, x, y, w, h, title) {
  c.fillStyle = 'rgba(18,26,40,.94)'; rr(c, x, y, w, h, 10); c.fill();
  c.strokeStyle = '#c9a44c'; c.lineWidth = 1.6; rr(c, x, y, w, h, 10); c.stroke();
  if (title) text(c, title, x + 14, y + 17, 15, '#ffd76a', 'left', true);
}

function drawSidebar(c, st) {
  const map = st.map;
  panel(c, SIDE_X, 118, SIDE_W, 86, `⚑ ${map.objectiveText}`);
  const foes = st.units.filter(u => u.side === 'enemy' && u.hp > 0).length;
  const mine = st.units.filter(u => u.side === 'player' && u.hp > 0).length;
  text(c, `Turn ${st.turn}${map.surviveTurns ? ' / ' + map.surviveTurns : ''}   ·   Your force ${mine}   ·   Enemy ${foes}`,
    SIDE_X + 14, 152, 16, '#e8e2d0', 'left', true);
  text(c, st.phase === 'player' ? '▶ PLAYER PHASE — move every blue unit' : '▶ ENEMY PHASE — hold the line!',
    SIDE_X + 14, 178, 15, st.phase === 'player' ? '#54d8ff' : '#ff8a70', 'left', true);

  // roster
  panel(c, SIDE_X, 212, SIDE_W, 196, 'Your company  (Lv · HP · XP)');
  const roster = st.units.filter(u => u.side === 'player');
  roster.forEach((u, i) => {
    const y = 246 + i * 23;
    const dead = u.hp <= 0;
    text(c, dead ? '✝' : u.acted ? '✓' : '●', SIDE_X + 16, y, 13,
      dead ? '#ff6a55' : u.acted ? '#8a94a6' : '#54d8ff', 'left', true);
    text(c, `${u.name} the ${u.label}`, SIDE_X + 38, y, 15, dead ? '#7a8090' : '#f0ead8');
    text(c, `Lv ${u.level}`, SIDE_X + 238, y, 14, '#ffd76a', 'left', true);
    c.fillStyle = 'rgba(255,255,255,.14)'; rr(c, SIDE_X + 282, y - 5, 72, 10, 4); c.fill();
    if (!dead) { c.fillStyle = u.hp / u.maxHp > .3 ? '#57d95e' : '#ff5040'; rr(c, SIDE_X + 282, y - 5, 72 * u.hp / u.maxHp, 10, 4); c.fill(); }
    text(c, dead ? 'fallen' : `${u.hp}/${u.maxHp}`, SIDE_X + 362, y, 13, '#cfe3f5', 'left', false, 'Verdana');
  });

  // selected / forecast / terrain panel
  const sel = st.selected || st.hoverUnit;
  if (st.forecastTarget && st.selected) {
    const a = st.selected, d = st.forecastTarget;
    const fc = forecast(map, a, d, st.movedTiles || 0);
    panel(c, SIDE_X, 416, SIDE_W, 212, '⚔  ATTACK FORECAST');
    const col = (u, x, align) => {
      text(c, `${u.name}`, x, 452, 19, u.side === 'player' ? '#54d8ff' : '#ff8a70', align, true);
      text(c, `${u.label} Lv ${u.level}`, x, 474, 13.5, '#b9c4d4', align);
      text(c, u.weapon, x, 493, 13, '#8a94a6', align, false);
    };
    col(a, SIDE_X + 20, 'left'); col(d, SIDE_X + SIDE_W - 20, 'right');
    text(c, 'VS', SIDE_X + SIDE_W / 2, 462, 22, '#ffd76a', 'center', true);
    const row = (label, va, vd, y, hot) => {
      text(c, label, SIDE_X + SIDE_W / 2, y, 13.5, '#8a94a6', 'center', true);
      text(c, va, SIDE_X + 66, y, 19, hot ? '#ffd76a' : '#f0ead8', 'center', true, 'Verdana');
      text(c, vd, SIDE_X + SIDE_W - 66, y, 19, '#f0ead8', 'center', true, 'Verdana');
    };
    row('DAMAGE', `${fc.attacker.dmg}${fc.attacker.doubles ? ' ×2' : ''}`,
      fc.defender ? `${fc.defender.dmg}${fc.defender.doubles ? ' ×2' : ''}` : '—', 524, fc.lethal);
    row('HIT', `${fc.attacker.hit}%`, fc.defender ? `${fc.defender.hit}%` : 'no counter', 552);
    row('CRIT', `${fc.attacker.crit}%`, fc.defender ? `${fc.defender.crit}%` : '—', 580);
    row('HP AFTER', `${a.hp} → ${fc.attackerHpAfter}`, `${d.hp} → ${fc.defenderHpAfter}`, 608, fc.lethal);
    if (fc.lethal) text(c, '☠ LETHAL — this strike can kill', SIDE_X + SIDE_W / 2, 632, 14, '#ff8a70', 'center', true);
  } else if (sel) {
    panel(c, SIDE_X, 416, SIDE_W, 212, `${sel.side === 'player' ? '◆' : '◆'} ${sel.name} the ${sel.label}  ·  Lv ${sel.level}`);
    text(c, `${sel.weapon}   ·   range ${sel.rangeMin}–${sel.rangeMax}   ·   move ${sel.move}${sel.fly ? ' (flies)' : ''}`,
      SIDE_X + 16, 450, 15, '#ffd76a');
    const stats = [['HP', `${sel.hp}/${sel.maxHp}`], ['ATK', sel.atk], ['DEF', sel.def],
      ['SPD', sel.spd], ['SKL', sel.skl], ['XP', sel.side === 'player' ? sel.xp : '—']];
    stats.forEach(([k, v], i) => {
      const x = SIDE_X + 16 + (i % 3) * 136, y = 484 + Math.floor(i / 3) * 34;
      text(c, k, x, y, 13, '#8a94a6', 'left', true);
      text(c, `${v}`, x + 44, y, 18, '#f0ead8', 'left', true, 'Verdana');
    });
    text(c, sel.blurb, SIDE_X + 16, 562, 14.5, '#cfe3f5');
    const t = TERRAIN[map.rows[sel.y][sel.x]];
    text(c, `Standing on ${t.name}: ${t.blurb}`, SIDE_X + 16, 590, 14, '#9fd8a8');
    text(c, st.hint || 'Blue = move · red edge = attack range', SIDE_X + 16, 618, 14, '#8a94a6');
  } else {
    panel(c, SIDE_X, 416, SIDE_W, 212, 'Orders');
    const lines = [
      'Click a blue unit: blue tiles are its move,',
      'the red fringe is where it can strike.',
      'Forests and hills grant cover; forts heal.',
      'Archers shoot over the front line (range 2),',
      'mages melt armour, lancers charge,',
      'the skyrider ignores rivers and peaks.',
      'Fallen heroes stay fallen. Protect Maren!',
    ];
    lines.forEach((l, i) => text(c, l, SIDE_X + 16, 452 + i * 24, 15.5, '#d8e2ee'));
  }

  // buttons
  for (const [name, b] of Object.entries(BTN)) {
    if (name === 'strike' && !st.forecastTarget) continue;
    if (name !== 'strike' && st.forecastTarget) continue;
    const active = name !== 'end' || st.phase === 'player';
    c.fillStyle = name === 'strike' ? '#a83232' : active ? '#274b63' : '#333c4a';
    rr(c, b.x, b.y, b.w, b.h, 9); c.fill();
    c.strokeStyle = '#c9a44c'; c.lineWidth = 1.6; rr(c, b.x, b.y, b.w, b.h, 9); c.stroke();
    text(c, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, name === 'strike' ? 21 : 16, '#ffeec2', 'center', true);
  }
}

export function draw(c, st, time) {
  c.fillStyle = '#141e2e'; c.fillRect(0, 0, 1280, 800);
  const grad = c.createLinearGradient(0, 0, 0, 118);
  grad.addColorStop(0, '#22364f'); grad.addColorStop(1, '#182639');
  c.fillStyle = grad; c.fillRect(0, 0, 1280, 108);
  c.fillStyle = '#c9a44c'; c.fillRect(0, 108, 1280, 3);
  text(c, '⚔  BANNERFALL TACTICS', 26, 36, 34, '#ffeec2', 'left', true);
  text(c, `${st.map.chapter} — ${st.map.title}`, 28, 74, 19, '#9fd8ff', 'left', true);
  text(c, st.map.intro, 28, 96, 14.5, '#b9c4d4');
  // turn-order pips: every living unit in acting order
  text(c, 'TURN ORDER', 880, 28, 13, '#8a94a6', 'left', true);
  const order = st.units.filter(u => u.hp > 0);
  order.forEach((u, i) => {
    const x = 880 + i * 26, y = 56;
    c.fillStyle = u.side === 'player' ? (u.acted ? '#3a5a6e' : '#2a9ec4') : '#a83232';
    c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill();
    c.strokeStyle = st.selected === u ? '#ffe27a' : 'rgba(255,255,255,.35)';
    c.lineWidth = st.selected === u ? 3 : 1.2; c.stroke();
    text(c, u.name[0], x, y + 1, 12, '#fff', 'center', true, 'Verdana');
  });
  text(c, st.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE', 880, 92, 17,
    st.phase === 'player' ? '#54d8ff' : '#ff8a70', 'left', true);
  text(c, `TURN ${st.turn}`, 1246, 92, 17, '#ffeec2', 'right', true);

  // board frame
  c.fillStyle = '#0e1622'; rr(c, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 10); c.fill();
  c.strokeStyle = '#c9a44c'; c.lineWidth = 2; rr(c, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 10); c.stroke();
  drawTerrain(c, st.map, time);
  drawOverlays(c, st, time);
  const sorted = [...st.units].filter(u => u.hp > 0 || u.ghost > 0).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(c, u, time);

  // combat log strip under the board
  panel(c, BOARD_X - 8, 692, COLS * TILE + 16, 92, null);
  st.log.slice(-3).forEach((l, i) =>
    text(c, l, BOARD_X + 8, 716 + i * 24, 15.5, i === 2 ? '#f0ead8' : '#93a5ba'));

  drawSidebar(c, st);

  // floating combat text
  for (const f of st.floaters) {
    c.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    text(c, f.text, BOARD_X + f.x * TILE + TILE / 2, BOARD_Y + f.y * TILE - f.t * 44,
      f.big ? 30 : 22, f.color, 'center', true, 'Verdana');
    c.globalAlpha = 1;
  }

  if (st.banner) {
    c.fillStyle = 'rgba(10,14,22,.45)'; c.fillRect(0, 300, 1280, 150);
    c.fillStyle = st.banner.color; c.fillRect(0, 300, 1280, 4); c.fillRect(0, 446, 1280, 4);
    text(c, st.banner.text, 640, 358, 58, '#ffeec2', 'center', true);
    text(c, st.banner.sub || '', 640, 408, 21, '#d8e2ee', 'center');
  }
  if (st.screen === 'title') drawTitle(c, st, time);
  if (st.screen === 'help') drawHelp(c);
  if (st.screen === 'win' || st.screen === 'lose' || st.screen === 'campaign') drawEnd(c, st);
}

function drawTitle(c, st, time) {
  c.fillStyle = 'rgba(10,16,28,.72)'; c.fillRect(0, 0, 1280, 800);
  panel(c, 290, 120, 700, 560, null);
  text(c, '⚔', 640, 196, 54, '#ffd76a', 'center', true);
  text(c, 'BANNERFALL', 640, 262, 63, '#ffeec2', 'center', true);
  text(c, 'T A C T I C S', 640, 322, 34, '#54d8ff', 'center', true);
  text(c, 'A three-chapter turn-based tactics campaign', 640, 366, 20, '#d8e2ee', 'center');
  const rows = [
    'Chapter I — The Broken Ford · rout the raiders',
    'Chapter II — The Ember Keep · seize the throne',
    'Chapter III — Hold Until Dawn · survive the night',
  ];
  rows.forEach((r, i) => text(c, r, 640, 414 + i * 32, 18.5, '#cfe3f5', 'center'));
  text(c, '7 heroes · 6 classes · terrain, counters, permadeath', 640, 528, 17, '#9fd8a8', 'center');
  const pulse = 0.75 + 0.25 * Math.sin(time / 320);
  c.globalAlpha = pulse;
  text(c, '▶  CLICK OR PRESS ENTER TO BEGIN', 640, 592, 24, '#ffd76a', 'center', true);
  c.globalAlpha = 1;
  text(c, 'Mouse + keyboard · H for help · M for sound', 640, 634, 15, '#8a94a6', 'center');
}

function drawHelp(c) {
  c.fillStyle = 'rgba(10,16,28,.78)'; c.fillRect(0, 0, 1280, 800);
  panel(c, 240, 90, 800, 620, null);
  text(c, 'HOW TO COMMAND', 640, 140, 36, '#ffeec2', 'center', true);
  const lines = [
    ['Click / Enter', 'Select a blue unit, then a blue tile to move'],
    ['Red fringe', 'Tiles that unit can attack after moving'],
    ['Click an enemy', 'See the forecast: damage, hit %, crit, HP after'],
    ['Enter / STRIKE', 'Confirm the attack — enemies counterattack!'],
    ['Cleric', 'Click a wounded ally to heal 12 HP'],
    ['W / Wait button', 'End that unit’s turn without attacking'],
    ['E', 'End your phase; the enemy then moves'],
    ['Tab · Arrows', 'Cycle units · move the cursor'],
    ['Terrain', 'Forest/hill/fort: +DEF & avoid · fort heals 4'],
    ['Classes', 'Archer range 2 · mage melts armour · lancer'],
    ['', 'charges (+2) · skyrider flies · bows hurt fliers'],
    ['Growth', 'Kills earn XP; level-ups persist all campaign'],
    ['Permadeath', 'Fallen heroes never return. Maren must live'],
    ['H / Esc', 'Close this help'],
  ];
  lines.forEach(([k, v], i) => {
    text(c, k, 330, 196 + i * 35, 18, '#ffd76a', 'left', true);
    text(c, v, 520, 196 + i * 35, 18, '#e8e2d0');
  });
}

function drawEnd(c, st) {
  c.fillStyle = 'rgba(10,16,28,.74)'; c.fillRect(0, 0, 1280, 800);
  panel(c, 300, 190, 680, 420, null);
  const win = st.screen !== 'lose';
  text(c, win ? '★' : '✝', 640, 272, 56, win ? '#ffd76a' : '#ff8a70', 'center', true);
  text(c, st.screen === 'campaign' ? 'THE BANNER STANDS' : win ? 'VICTORY' : 'THE BANNER FALLS',
    640, 344, 48, '#ffeec2', 'center', true);
  text(c, st.endText || '', 640, 398, 20, '#d8e2ee', 'center');
  const survivors = st.units.filter(u => u.side === 'player' && u.hp > 0)
    .map(u => `${u.name} Lv${u.level}`).join(' · ');
  text(c, survivors || 'No one came home.', 640, 448, 17, '#9fd8a8', 'center');
  text(c, win ? '▶ Click / Enter for the next chapter' : '▶ Click / Enter to try the chapter again',
    640, 528, 22, '#ffd76a', 'center', true);
}
