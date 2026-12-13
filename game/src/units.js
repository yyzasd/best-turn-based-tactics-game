// units.js — six player classes, enemy variants, XP and level-ups.
export const CLASSES = {
  lord:     { label: 'Lord',     move: 5, hp: 24, atk: 11,  def: 6, spd: 8,  skl: 9,  rangeMin: 1, rangeMax: 1, weapon: 'Oathblade',   blurb: 'Seizes thrones. If Maren falls, all is lost.' },
  knight:   { label: 'Knight',   move: 4, hp: 30, atk: 11, def: 11, spd: 4, skl: 7,  rangeMin: 1, rangeMax: 1, weapon: 'Tower lance', blurb: 'A walking wall. Slow, nearly unbreakable.' },
  archer:   { label: 'Archer',   move: 5, hp: 20, atk: 10,  def: 4, spd: 9,  skl: 11, rangeMin: 2, rangeMax: 2, weapon: 'Yew longbow', blurb: 'Strikes at range 2, cannot counter up close.' },
  mage:     { label: 'Mage',     move: 5, hp: 18, atk: 13, def: 3, spd: 7,  skl: 9,  rangeMin: 1, rangeMax: 2, weapon: 'Ember tome',  blurb: 'Magic ignores half of armour. Fragile.' },
  cleric:   { label: 'Cleric',   move: 5, hp: 19, atk: 4,  def: 4, spd: 8,  skl: 8,  rangeMin: 1, rangeMax: 1, weapon: 'Mend staff',  blurb: 'Heals allies for 12. Keep her behind the line.', healer: true, heal: 12 },
  lancer:   { label: 'Lancer',   move: 7, hp: 24, atk: 10, def: 6, spd: 10, skl: 8,  rangeMin: 1, rangeMax: 1, weapon: 'Ash lance',   blurb: 'Cavalry: huge move, +2 ATK after moving 4+.', mounted: true },
  skyrider: { label: 'Skyrider', move: 7, hp: 21, atk: 10,  def: 5, spd: 11, skl: 9,  rangeMin: 1, rangeMax: 1, weapon: 'Gale spear',  blurb: 'Flies over rivers and peaks. Bows hurt (+6).', fly: true },
  brute:    { label: 'Brute',    move: 5, hp: 26, atk: 11, def: 5, spd: 5,  skl: 6,  rangeMin: 1, rangeMax: 1, weapon: 'Maul',        blurb: 'Hits like a falling gate.' },
  boss:     { label: 'Warlord',  move: 5, hp: 34, atk: 12, def: 8, spd: 7,  skl: 9,  rangeMin: 1, rangeMax: 1, weapon: 'Cinder axe',  blurb: 'The enemy commander. Bring everyone.' },
};

export const PLAYER_NAMES = {
  lord: 'Maren', knight: 'Bram', archer: 'Wren', mage: 'Odile',
  cleric: 'Sister Lio', lancer: 'Cass', skyrider: 'Pell',
};
const ENEMY_NAMES = ['Varg', 'Hessa', 'Rook', 'Mirel', 'Tusk', 'Odran', 'Sable', 'Kett', 'Yara', 'Fenwick'];

let nextId = 1;
export function makeUnit(cls, side, x, y, chapter = 0, saved = null) {
  const c = CLASSES[cls];
  const scale = side === 'enemy' ? chapter : 0;
  const u = {
    id: nextId++, cls, side, x, y, px: x, py: y,
    name: side === 'player' ? PLAYER_NAMES[cls] : ENEMY_NAMES[(nextId + x + y) % ENEMY_NAMES.length],
    label: c.label, weapon: c.weapon, blurb: c.blurb,
    move: c.move, rangeMin: c.rangeMin, rangeMax: c.rangeMax,
    fly: !!c.fly, mounted: !!c.mounted, healer: !!c.healer, heal: c.heal || 0,
    maxHp: c.hp + scale * 3, atk: c.atk + scale, def: c.def + Math.floor(scale / 2),
    spd: c.spd, skl: c.skl, level: 1 + scale, xp: 0,
    acted: false, moved: false, flash: 0, boss: cls === 'boss',
  };
  u.hp = u.maxHp;
  if (saved) Object.assign(u, saved, { x, y, px: x, py: y, acted: false, moved: false });
  return u;
}

// XP: a kill is worth far more than a scratch. Level-ups are seeded by
// the unit so the same fight always grows the same soldier.
export function gainXp(unit, amount, log) {
  if (unit.side !== 'player' || unit.hp <= 0) return;
  unit.xp += amount;
  while (unit.xp >= 100) {
    unit.xp -= 100;
    unit.level += 1;
    const gains = [];
    const roll = (salt) => ((unit.id * 31 + unit.level * 17 + salt * 13) % 100) < 65;
    if (roll(1)) { unit.maxHp += 2; unit.hp += 2; gains.push('HP+2'); }
    if (roll(2)) { unit.atk += 1; gains.push('ATK+1'); }
    if (roll(3)) { unit.def += 1; gains.push('DEF+1'); }
    if (roll(4)) { unit.spd += 1; gains.push('SPD+1'); }
    if (roll(5)) { unit.skl += 1; gains.push('SKL+1'); }
    log.push(`${unit.name} reached Lv ${unit.level}! ${gains.join(' ') || 'No stat gains.'}`);
  }
}

export function snapshotRoster(units) {
  const saved = {};
  for (const u of units) {
    if (u.side !== 'player') continue;
    saved[u.cls] = {
      level: u.level, xp: u.xp, maxHp: u.maxHp, atk: u.atk, def: u.def,
      spd: u.spd, skl: u.skl, hp: Math.max(1, u.hp), dead: u.hp <= 0,
    };
  }
  return saved;
}
