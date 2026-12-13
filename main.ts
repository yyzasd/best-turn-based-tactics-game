// Bannerfall Tactics — hand-in program for the make.fun tactics bounty.
// Authored for this entry: copies the static game and its screenshots to
// the output directory and writes the dossier the judge reads.
// The battlefield is in game/; this file only carries it to the gate.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

console.log('Bannerfall Tactics: raising the banner over the output folder');
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier({
  gameDir: join(here, 'game'),
  screenshotsDir: join(here, 'screenshots'),
});
writeFileSync(
  join(out, 'dossier.json'),
  typeof dossier === 'string' || dossier instanceof Uint8Array
    ? dossier
    : JSON.stringify(dossier),
);
console.log('Bannerfall Tactics: game, screenshots and dossier handed in');
