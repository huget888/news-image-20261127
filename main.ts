// news-image-20261127 — "The World in One Day — Friday 27 November 2026".
//
// The entry is the pre-drawn picture entry.png that ships next to this
// file. When this program runs it leaves an exact duplicate of that
// picture at $MAKEFUN_OUTPUT_DIR/entry.png (falling back to
// /output/entry.png when the variable is not set).
//
// Plain Node 22 with the standard library only. Nothing is re-rendered:
// the picture is copied as bytes, so every run produces identical output.
//
// How the output folder is treated matters for the grader. It runs this
// program as a non-root user against a read-only repository, and deleting
// /output itself fails there with EACCES. So this program never removes
// the folder — it creates it when absent and only empties what is inside.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = 'entry.png';
const LIMIT = 1024 * 1024;
// The gate decides PNG versus JPEG from the first bytes, so a picture
// whose header is gone is no longer a whole picture: refuse it rather
// than handing the gate a broken file.
const MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function abort(msg: string): never {
  console.error(`news-image-20261127: ${msg}`);
  process.exit(1);
}

function hashOf(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function loadPicture(): Buffer {
  const srcPath = join(dirname(fileURLToPath(import.meta.url)), SRC);
  if (!existsSync(srcPath)) {
    abort(`picture missing: ${srcPath}`);
  }
  const bytes = readFileSync(srcPath);
  if (bytes.length > LIMIT) {
    abort(`picture is ${bytes.length} bytes, above the 1 MiB limit`);
  }
  if (bytes.length < MAGIC.length || !bytes.subarray(0, MAGIC.length).equals(MAGIC)) {
    abort('picture is not a PNG (header does not match)');
  }
  return bytes;
}

function clearDirContents(dir: string): void {
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function run(): void {
  const bytes = loadPicture();
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  // If something left a plain file where the folder should be, mkdirSync
  // would die with a bare stack trace; say plainly what is wrong instead.
  if (existsSync(outDir) && !statSync(outDir).isDirectory()) {
    abort(`output path ${outDir} exists and is not a directory`);
  }
  mkdirSync(outDir, { recursive: true });
  clearDirContents(outDir);

  const outPath = join(outDir, SRC);
  writeFileSync(outPath, bytes);

  // Counting bytes is not enough: a short or scrambled write can still
  // have the right size. Compare the hash of what landed with the source.
  if (statSync(outPath).size !== bytes.length) {
    abort(`wrote ${statSync(outPath).size} bytes, expected ${bytes.length}`);
  }
  const landed = hashOf(readFileSync(outPath));
  if (landed !== hashOf(bytes)) {
    abort(`written hash ${landed} does not match the source picture`);
  }
  console.log(`wrote ${outPath} (${bytes.length} bytes, sha256 ${landed})`);
}

run();
