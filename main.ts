// news-image-20261127 — "The World in One Day — Friday 27 November 2026".
//
// The entry is the pre-drawn image entry.png sitting next to this file.
// Running this program drops a byte-for-byte copy of it at
// $MAKEFUN_OUTPUT_DIR/entry.png (or /output/entry.png when that variable
// is not set).
//
// Node 22, standard library only. The run is deterministic: the image is
// copied, never re-rendered, so every run writes the same bytes.
//
// The output directory is handled the way the grader needs it: the folder
// itself is never removed — the grader runs as a non-root user on a
// read-only repo, where deleting /output fails with EACCES — only the
// files inside it are cleared, and the folder is created when missing.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const IMAGE_NAME = 'entry.png';
// The gate tells PNG from JPEG by magic bytes, so an image that lost its
// header is not a whole image any more; refuse it instead of shipping it.
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ONE_MIB = 1024 * 1024;

function fail(reason: string): never {
  console.error(`news-image-20261127: ${reason}`);
  process.exit(1);
}

function clearContents(dir: string): void {
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function readImage(): Buffer {
  const imagePath = join(dirname(fileURLToPath(import.meta.url)), IMAGE_NAME);
  if (!existsSync(imagePath)) {
    fail(`source image not found: ${imagePath}`);
  }
  const image = readFileSync(imagePath);
  if (image.length > ONE_MIB) {
    fail(`source image is ${image.length} bytes, over the 1 MiB limit`);
  }
  if (image.length < PNG_MAGIC.length || !image.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
    fail('source image is not a PNG (bad magic bytes)');
  }
  return image;
}

function main(): void {
  const image = readImage();

  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  mkdirSync(outDir, { recursive: true });
  clearContents(outDir);

  const destPath = join(outDir, IMAGE_NAME);
  writeFileSync(destPath, image);

  const writtenBytes = statSync(destPath).size;
  if (writtenBytes !== image.length) {
    fail(`wrote ${writtenBytes} bytes, expected ${image.length}`);
  }
  // A size check alone would miss a truncated or garbled write, so verify
  // the bytes that landed, not just their count.
  const sourceHash = createHash('sha256').update(image).digest('hex');
  const writtenHash = createHash('sha256').update(readFileSync(destPath)).digest('hex');
  if (writtenHash !== sourceHash) {
    fail(`written file hash ${writtenHash} does not match source ${sourceHash}`);
  }
  console.log(`wrote ${destPath} (${writtenBytes} bytes, sha256 ${writtenHash})`);
}

main();
