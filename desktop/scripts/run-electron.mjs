/** Launches Electron against the exported web bundle (or a dev server URL). */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktop = path.resolve(here, '..');
const electronExe = path.join(desktop, 'tools', 'node_modules', 'electron', 'dist', 'electron.exe');
const mainEntry = path.join(desktop, 'electron-app', 'main', 'index.js');

if (!fs.existsSync(electronExe)) {
  console.error('Electron is not installed yet. Run:  npm run tools:install');
  process.exit(1);
}

const devUrl = process.env.SEAFARER_DEV_URL || '';
const env = {
  ...process.env,
  SEAFARER_DEV: devUrl ? '1' : '',
  ...(devUrl ? { SEAFARER_DEV_URL: devUrl } : {}),
};
// Some shells (and CI harnesses) set this; it would make Electron run as Node.
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronExe, [mainEntry], { cwd: desktop, stdio: 'inherit', env });
child.on('exit', (code) => process.exit(code ?? 0));
