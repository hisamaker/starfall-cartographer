// Starfall Cartographer — entry point (Node 22, standard library only).
// The game itself is the static site under game/ (offline, no network).
// This program hands it in: it copies game/ and screenshots/ beside this
// file into the output directory and writes dossier.json there with the
// vendored make.fun library, so the judge reads the same summary locally
// and in the grader. Output is deterministic: no timestamps, no randomness,
// sorted copies only — two runs write identical bytes.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader mounts the repository read-only and runs from another cwd, so
// every path is resolved from this file, never from the working directory.
function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true, force: true });
  // Copies can inherit read-only modes; normalise so a second run can
  // overwrite the first run's files in the same output directory.
  const normalise = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        chmodSync(path, 0o755);
        normalise(path);
      } else if (entry.isFile()) {
        chmodSync(path, 0o644);
      }
    }
  };
  normalise(to);
}

mkdirSync(outputDir, { recursive: true });
copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
if (existsSync(join(repoRoot, 'screenshots'))) {
  copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
} else {
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
}

// Caps mirror the scorer: at most 4 screenshots of 256 KiB, at most 993
// entries and 48 MiB under game/, dossier source text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
  const gameFiles = readdirSync(join(outputDir, 'game'), { recursive: true }).length;
  console.log(`Starfall Cartographer: dossier.json written (${statSync(dossierPath).size} bytes, ${gameFiles} game entries).`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
