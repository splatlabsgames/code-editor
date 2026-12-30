/**
 * Builds the proof page into example/dist/proof. It is one plain file and one
 * script, so it opens straight from the folder.
 *
 *   pnpm proof
 */
import { copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { build } from "esbuild";

const PROOF = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../example/proof",
);

export async function buildProof(
  outdir = path.resolve(PROOF, "../dist/proof"),
) {
  await build({
    entryPoints: [path.join(PROOF, "main.ts")],
    outdir,
    bundle: true,
    format: "iife",
    target: "es2022",
    logLevel: "warning",
  });
  await copyFile(
    path.join(PROOF, "index.html"),
    path.join(outdir, "index.html"),
  );
  return outdir;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(`Open ${path.join(await buildProof(), "index.html")}`);
