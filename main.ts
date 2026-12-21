// The Fogharbour Clocktower — dossier builder.
//
// The grader runs `node main.ts` (Node 22, erasable TypeScript, no build
// step, no dependencies). It rebuilds dossier.json from game/ and
// screenshots/ with the vendored make.fun library, byte for byte, and
// compares it against the submitted dossier. The output is deterministic:
// the same directory always writes the same bytes.
//
// MAKEFUN_OUTPUT_DIR, when set, is where dossier.json is written. If that
// directory already holds the entry (game/ + screenshots/), the dossier is
// built from it directly; otherwise it is built from this repository root
// and written into the output directory.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : repoDir;

const entryDir = existsSync(join(outputDir, 'game')) ? outputDir : repoDir;

const dossier = buildDossier(entryDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'dossier.json'), dossier);

const parsed = JSON.parse(new TextDecoder().decode(dossier)) as {
  text?: string;
  images?: unknown[];
};
const textBytes = parsed.text ? new TextEncoder().encode(parsed.text).length : 0;
console.log(
  `dossier.json written: ${dossier.length} bytes total, ` +
  `${textBytes} bytes of text (cap 163840), ` +
  `${parsed.images ? parsed.images.length : 0} screenshots`,
);
