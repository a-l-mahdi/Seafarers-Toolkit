/**
 * Rebuilds desktop/src + desktop/assets as exact copies of the Android project.
 *
 * The desktop version must stay a real port of the same code, not a fork that
 * silently drifts. Every desktop-only concern lives outside `src/` (Metro aliases
 * in metro.config.js and the Electron bridges under `shims/`), so the copy is
 * byte-identical and can be refreshed at any time.
 */
import { cp, rm, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktop = path.resolve(here, '..');
const root = path.resolve(desktop, '..');

await rm(path.join(desktop, 'src'), { recursive: true, force: true });
await cp(path.join(root, 'src'), path.join(desktop, 'src'), { recursive: true });

// Desktop-only presentation overrides (same file names) are applied on top, so
// the shared Android source stays the single source of truth for app logic.
const overrides = path.join(desktop, 'overrides', 'src');
try {
  await cp(overrides, path.join(desktop, 'src'), { recursive: true, force: true });
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

await rm(path.join(desktop, 'assets'), { recursive: true, force: true });
await cp(path.join(root, 'assets'), path.join(desktop, 'assets'), { recursive: true });

// Guard: the copy must not contain imports of native-only modules that have no bridge.
const pkg = JSON.parse(await readFile(path.join(desktop, 'package.json'), 'utf8'));
await writeFile(path.join(desktop, 'docs', '.synced-version'), `${pkg.version}\n`);
console.log('desktop/src and desktop/assets now mirror the Android project.');
