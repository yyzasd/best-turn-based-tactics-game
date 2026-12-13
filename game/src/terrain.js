// terrain.js — tile types, movement costs, defence, and pathfinding.
export const COLS = 14;
export const ROWS = 10;
export const TILE = 56;
export const BOARD_X = 24;
export const BOARD_Y = 118;

export const TERRAIN = {
  '.': { name: 'Plain',   cost: 1, def: 0, avoid: 0,  heal: 0, blurb: 'Open ground. No bonus.' },
  'R': { name: 'Road',    cost: 1, def: 0, avoid: 0,  heal: 0, blurb: 'Fast going, no cover.' },
  'F': { name: 'Forest',  cost: 2, def: 1, avoid: 20, heal: 0, blurb: '+1 DEF, +20 avoid. Slow for horses.' },
  'H': { name: 'Hill',    cost: 2, def: 1, avoid: 15, heal: 0, blurb: '+1 DEF, +15 avoid, +1 range for archers.' },
  'T': { name: 'Fort',    cost: 2, def: 2, avoid: 20, heal: 4, blurb: '+2 DEF, +20 avoid, heals 4 HP a turn.' },
  'W': { name: 'River',   cost: 99, def: 0, avoid: 0, heal: 0, blurb: 'Only fliers may cross.' },
  'B': { name: 'Bridge',  cost: 1, def: 0, avoid: 0,  heal: 0, blurb: 'A narrow crossing. Hold it.' },
  'M': { name: 'Peak',    cost: 99, def: 2, avoid: 20, heal: 0, blurb: 'Impassable except to fliers.' },
  'S': { name: 'Throne',  cost: 2, def: 2, avoid: 20, heal: 4, blurb: 'Seize it with your lord to win.' },
  'G': { name: 'Gate',    cost: 2, def: 2, avoid: 20, heal: 4, blurb: 'Defend the gate until dawn.' },
};

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[map.rows[y][x]] || TERRAIN['.'];
}
export function tileChar(map, x, y) { return map.rows[y][x]; }
export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Dijkstra over movement points. Fliers pay 1 everywhere; cavalry pay
// extra in forest; nobody may end on an occupied tile, allies may be
// passed through, enemies block.
export function reachableTiles(map, unit, units) {
  const occ = new Map();
  for (const u of units) if (u.hp > 0 && u !== unit) occ.set(key(u.x, u.y), u);
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    if (cur.d > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const blocker = occ.get(key(nx, ny));
      if (blocker && blocker.side !== unit.side) continue;
      let cost = terrainAt(map, nx, ny).cost;
      if (unit.fly) cost = 1;
      else if (unit.mounted && tileChar(map, nx, ny) === 'F') cost = 3;
      if (cost >= 99) continue;
      const nd = cur.d + cost;
      if (nd > unit.move) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  const out = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    if (!occ.has(k)) out.set(k, { x, y, cost: d });
  }
  return { tiles: out, prev };
}

export function pathTo(prev, unit, tx, ty) {
  const path = [];
  let k = key(tx, ty);
  const start = key(unit.x, unit.y);
  let guard = 0;
  while (k && k !== start && guard++ < 200) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
    k = prev.get(k);
  }
  return path;
}

// Every tile a unit could strike after moving (for the red overlay).
export function threatTiles(map, unit, units) {
  const { tiles } = reachableTiles(map, unit, units);
  const set = new Set();
  const maxR = unit.rangeMax + (unit.cls === 'archer' ? 0 : 0);
  for (const t of tiles.values()) {
    for (let dx = -maxR; dx <= maxR; dx++) {
      for (let dy = -maxR; dy <= maxR; dy++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < unit.rangeMin || d > maxR) continue;
        const x = t.x + dx, y = t.y + dy;
        if (x >= 0 && y >= 0 && x < COLS && y < ROWS) set.add(key(x, y));
      }
    }
  }
  return set;
}
