// combat.js — damage forecast, hit/crit, counters, doubling.
import { terrainAt, manhattan } from './terrain.js';

export function inRange(attacker, defender, from = attacker) {
  const d = manhattan(from, defender);
  let max = attacker.rangeMax;
  return d >= attacker.rangeMin && d <= max;
}

// One strike's numbers, exactly as the forecast panel shows them.
export function strikeStats(map, attacker, defender, movedTiles = 0) {
  const ground = terrainAt(map, defender.x, defender.y);
  let atk = attacker.atk;
  if (attacker.mounted && movedTiles >= 4) atk += 2; // lance charge
  let def = defender.def + ground.def;
  if (attacker.cls === 'mage') def = Math.floor(defender.def / 2) + ground.def;
  let dmg = Math.max(0, atk - def);
  if (attacker.cls === 'archer' && defender.fly) dmg += 6; // bows vs wings
  const hit = Math.max(5, Math.min(100,
    88 + attacker.skl * 2 - defender.spd * 2 - ground.avoid));
  const crit = Math.max(0, Math.min(60, attacker.skl - 4));
  const doubles = attacker.spd >= defender.spd + 4;
  return { dmg, hit, crit, doubles, terrainDef: ground.def, terrainAvoid: ground.avoid };
}

export function forecast(map, attacker, defender, movedTiles = 0) {
  const mine = strikeStats(map, attacker, defender, movedTiles);
  const canCounter = inRange(defender, attacker) && !defender.healer;
  const theirs = canCounter ? strikeStats(map, defender, attacker, 0) : null;
  return {
    attacker: mine,
    defender: theirs,
    attackerHpAfter: Math.max(0, attacker.hp - (theirs ? theirs.dmg * (theirs.doubles ? 2 : 1) : 0)),
    defenderHpAfter: Math.max(0, defender.hp - mine.dmg * (mine.doubles ? 2 : 1)),
    lethal: mine.dmg * (mine.doubles ? 2 : 1) >= defender.hp,
  };
}

// Resolve a full exchange. `rng` is injected so tests are deterministic.
// Returns a list of events the renderer animates one by one.
export function resolveCombat(map, attacker, defender, rng, movedTiles = 0) {
  const events = [];
  const strike = (a, d, moved) => {
    if (a.hp <= 0 || d.hp <= 0) return;
    const s = strikeStats(map, a, d, moved);
    const roll = Math.floor(rng() * 100);
    if (roll >= s.hit) {
      events.push({ type: 'miss', from: a, to: d, why: `rolled ${roll} vs ${s.hit}% hit` });
      return;
    }
    const crit = Math.floor(rng() * 100) < s.crit;
    const dmg = crit ? s.dmg * 3 : s.dmg;
    d.hp = Math.max(0, d.hp - dmg);
    events.push({ type: crit ? 'crit' : 'hit', from: a, to: d, dmg, died: d.hp <= 0 });
  };
  strike(attacker, defender, movedTiles);
  if (defender.hp > 0 && inRange(defender, attacker) && !defender.healer) {
    strike(defender, attacker, 0);
  }
  if (attacker.hp > 0 && defender.hp > 0 && strikeStats(map, attacker, defender, movedTiles).doubles) {
    strike(attacker, defender, movedTiles);
  }
  return events;
}

export function healAmount(healer) { return healer.heal || 12; }
