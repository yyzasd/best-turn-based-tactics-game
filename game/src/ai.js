// ai.js — enemy phase brain: pick the best tile + target per unit.
import { reachableTiles, manhattan, terrainAt } from './terrain.js';
import { strikeStats, inRange } from './combat.js';

// Score every (destination, target) pair. The AI prefers kills, then
// expected damage, then safe ground, and it will not suicide into a
// counter it cannot survive unless the trade kills.
export function planEnemyMove(map, unit, units) {
  const foes = units.filter(u => u.side === 'player' && u.hp > 0);
  if (!foes.length) return { dest: { x: unit.x, y: unit.y }, target: null };
  const { tiles, prev } = reachableTiles(map, unit, units);
  let best = null;
  for (const dest of tiles.values()) {
    const moved = dest.cost;
    const groundBonus = terrainAt(map, dest.x, dest.y).def * 3
      + terrainAt(map, dest.x, dest.y).avoid / 10;
    for (const foe of foes) {
      if (!inRange(unit, foe, dest)) continue;
      if (unit.healer) continue;
      const s = strikeStats(map, unit, foe, moved);
      const expected = s.dmg * (s.doubles ? 2 : 1) * s.hit / 100;
      let score = expected * 10 + groundBonus;
      if (s.dmg * (s.doubles ? 2 : 1) >= foe.hp) score += 500;      // secure the kill
      if (foe.cls === 'cleric' || foe.cls === 'mage') score += 25;  // hunt the soft targets
      if (foe.cls === 'lord') score += 15;
      if (inRange(foe, unit, { x: foe.x, y: foe.y }) && manhattan(dest, foe) <= foe.rangeMax) {
        const back = strikeStats(map, foe, unit, 0);
        score -= back.dmg * back.hit / 100 * 6;                      // fear the counter
        if (back.dmg >= unit.hp && s.dmg < foe.hp) score -= 400;     // no pointless deaths
      }
      if (!best || score > best.score) best = { dest, target: foe, score, prev };
    }
  }
  if (best) return best;
  // No attack available: advance on the nearest foe, preferring cover.
  let bestDest = { x: unit.x, y: unit.y }, bestScore = -Infinity;
  for (const dest of tiles.values()) {
    const nearest = Math.min(...foes.map(f => manhattan(dest, f)));
    const score = -nearest * 10 + terrainAt(map, dest.x, dest.y).avoid / 5
      + terrainAt(map, dest.x, dest.y).def * 2;
    if (score > bestScore) { bestScore = score; bestDest = dest; }
  }
  return { dest: bestDest, target: null, prev };
}
