/**
 * Builds build/icon.ico from the pre-rendered sizes in build/icon-sizes.
 *
 * The ICO carries 16/24/32/48/64/128/256px entries. A single 256px entry is not
 * enough for Windows: the taskbar, Alt+Tab and Explorer pick small sizes, and a
 * one-size icon makes them fall back to the shell/Electron default.
 *
 * icon-sizes/*.png are the launcher artwork resized once from
 * assets/images/icon.png (committed so builds are reproducible offline).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktop = path.resolve(here, '..');
const sizesDir = path.join(desktop, 'build', 'icon-sizes');
const outPath = path.join(desktop, 'build', 'icon.ico');
const SIZES = [16, 24, 32, 48, 64, 128, 256];

const images = SIZES.map((size) => {
  const file = path.join(sizesDir, `icon-${size}.png`);
  const png = fs.readFileSync(file);
  if (png.readUInt32BE(0) !== 0x89504e47) throw new Error(`${file} is not a PNG`);
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  if (width !== size || height !== size) throw new Error(`${file} must be ${size}x${size}`);
  return { size, png };
});

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);

const directory = Buffer.alloc(16 * images.length);
let offset = header.length + directory.length;
images.forEach((entry, index) => {
  const at = index * 16;
  directory.writeUInt8(entry.size >= 256 ? 0 : entry.size, at);
  directory.writeUInt8(entry.size >= 256 ? 0 : entry.size, at + 1);
  directory.writeUInt8(0, at + 2);
  directory.writeUInt8(0, at + 3);
  directory.writeUInt16LE(1, at + 4);
  directory.writeUInt16LE(32, at + 6);
  directory.writeUInt32LE(entry.png.length, at + 8);
  directory.writeUInt32LE(offset, at + 12);
  offset += entry.png.length;
});

fs.writeFileSync(outPath, Buffer.concat([header, directory, ...images.map((entry) => entry.png)]));
console.log(`wrote ${outPath} (${SIZES.join('/')} px, ${fs.statSync(outPath).size} bytes)`);
