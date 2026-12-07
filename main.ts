// The Glass Ocean — hand-in program (Node 22, standard library only).
//
// The grader runs this file in a fresh container with the repository at
// /bot and a writable /output. It copies the playable game and its
// screenshots across, then asks the vendored make.fun library to build
// the dossier the judge reads. Locally, MAKEFUN_OUTPUT_DIR stands in for
// /output:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Caps from the bounty gate, mirrored so a local run refuses exactly what
// the server would: 160 KiB of dossier text, at most four screenshots of
// 256 KiB each, a game tree under 993 entries and 48 MiB, paths < 1000 B.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(folder: string): void {
  const from = join(repoRoot, folder);
  const to = join(outputDir, folder);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput("game");
copyIntoOutput("screenshots");

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
