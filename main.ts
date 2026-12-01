// MOTHLIGHT — a make.fun best-arcade-game entry (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library, no network
// request). This program hands it in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the judge
// reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files in all).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every refusal the entry would meet, one line each, so a local run names them all. */
function findRefusals(): string[] {
  const found: string[] = [];
  const gameDir = join(out, 'game');
  const countTree = (dir: string, rel: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        const sub = countTree(join(dir, entry.name), path);
        files += sub.files;
        bytes += sub.bytes;
      } else if (entry.isFile()) {
        files += 1;
        bytes += statSync(join(dir, entry.name)).size;
        if (Buffer.byteLength(path) > 1000) found.push(`dossier cap: game/${path} is over 1000 bytes`);
      } else {
        found.push(`dossier: game/${path} is a symbolic link or special file`);
      }
    }
    return { files, bytes };
  };
  if (!existsSync(gameDir)) {
    found.push('dossier: game/ is missing');
  } else {
    const tree = countTree(gameDir, '');
    if (tree.files > 993) found.push(`dossier cap: game/ has ${tree.files} files (max 993)`);
    if (tree.bytes > 50331648) found.push(`dossier cap: game/ is ${tree.bytes} bytes (max 50331648)`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('dossier: game/index.html is missing');
    else if (statSync(index).size > 1048576) found.push('dossier cap: game/index.html is over 1 MiB');
  }
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES)) {
      found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    }
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES)) {
        found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max 262144)`);
      }
    }
  }
  return found;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = findRefusals();
  if (found.length === 0) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(
      [
        `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
        ...found.map((line) => `  ${line}`),
        `(buildDossier stopped at the first it met: ${err.message})`,
      ].join('\n'),
    );
  }
  process.exitCode = 1;
}
