// Gardening game entry point.
//
// This script stages the entry for the scorer: it copies the playable
// game and its screenshots next to this file into the output folder, then
// asks the kit's dossier builder to describe exactly what is there and
// saves that description as dossier.json.
//
// The output folder comes from MAKEFUN_OUTPUT_DIR and falls back to
// /output when the variable is unset. Everything here runs on plain
// Node 22 with no dependencies beyond the standard library and the
// vendored dossier helper.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DOSSIER_MAX_BYTES,
  buildDossier,
  DossierError,
} from './vendor/makefun-game.ts';

// How much of the entry the dossier is allowed to quote, and the hard
// limits the scorer applies to the game tree and the screenshots. These
// numbers come from the bounty gate: the text budget, at most four
// screenshots of at most 256 KiB each, at most 993 entries under game/
// totalling at most 48 MiB, and no game path longer than 1000 bytes.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

// The two folders that make up the entry, named as they sit beside
// this file and as the dossier builder expects to find them.
const ENTRY_FOLDERS = ['game', 'screenshots'] as const;

// The folder this file lives in: the repository root.
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

// Where the staged entry goes.
const OUTPUT_DIR =
  process.env.MAKEFUN_OUTPUT_DIR !== undefined &&
  process.env.MAKEFUN_OUTPUT_DIR !== ''
    ? process.env.MAKEFUN_OUTPUT_DIR
    : '/output';

// Mirror one entry folder into the output folder when it exists. A
// missing folder is left for the dossier builder to complain about in
// its own terms instead of failing here with a bare filesystem error.
function stageFolder(name: string): void {
  const from = join(REPO_ROOT, name);
  if (!existsSync(from)) return;
  const to = join(OUTPUT_DIR, name);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true, force: true });
}

// Turn a dossier refusal into a short report on stderr: one line per
// refusal, naming the path, the cap it broke and the measured value
// (all three already sit inside the error's message), plus the cap's
// key when the error carries one. Anything that is not a dossier
// refusal is a real bug and is thrown back out to the caller.
function reportRefusal(error: DossierError): never {
  for (const line of error.message.split('\n')) {
    console.error(`refused: ${line}`);
  }
  if (error.limit !== null) {
    console.error(`refused: cap ${error.limit}`);
  }
  process.exit(1);
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const folder of ENTRY_FOLDERS) {
    stageFolder(folder);
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  } catch (error) {
    if (error instanceof DossierError) {
      reportRefusal(error);
    }
    throw error;
  }

  if (dossier.length > DOSSIER_MAX_BYTES) {
    throw new Error(
      `dossier.json would be ${dossier.length} bytes, over the ${DOSSIER_MAX_BYTES} a dossier may hold`,
    );
  }

  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  console.log(`wrote ${dossierPath} (${dossier.length} bytes)`);
}

main();
