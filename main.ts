// Void Cartographer — the hand-in program (Node 22, standard library only). It copies
// game/ and screenshots/ from beside this file to /output and writes /output/dossier.json
// with the vendored make.fun library, so the judge reads exactly what the player plays.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Copy the deliverable: the whole game, then the screenshots beside it.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of listProblems(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// ---- local refusal report: every cap the entry breaks, so the builder sees them all ----

function listProblems(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string) => {
    let items;
    try {
      items = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`game/ cannot be read`);
      return;
    }
    for (const item of items) {
      entries += 1;
      const childRel = rel ? `${rel}/${item.name}` : item.name;
      if (Buffer.byteLength(childRel) > caps.game_path_max_bytes) {
        found.push(`game/${childRel}: path is ${Buffer.byteLength(childRel)} bytes (max ${caps.game_path_max_bytes})`);
      }
      const child = join(path, item.name);
      if (item.isDirectory()) walk(child, childRel);
      else if (item.isFile()) bytes += lstatSync(child).size;
      else found.push(`game/${childRel}: not a plain file or directory`);
    }
  };
  if (!existsSync(join(gameDir, 'index.html'))) found.push('game/index.html is missing');
  walk(gameDir, '');
  if (entries > caps.game_max_files) found.push(`game/ has ${entries} entries (max ${caps.game_max_files})`);
  if (bytes > caps.game_max_bytes) found.push(`game/ is ${bytes} bytes (max ${caps.game_max_bytes})`);
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) found.push(`screenshots/ has ${shots.length} images (need 3 or 4)`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > (caps.screenshots?.max_bytes ?? 262144)) {
        found.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots?.max_bytes ?? 262144})`);
      }
      const head = readFileSync(join(shotsDir, name)).subarray(0, 8);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}
