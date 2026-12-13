/**
 * Development runner: Expo's Metro web server + Electron.
 * React Native Fast Refresh keeps working; Electron simply loads the dev server,
 * exactly like a browser would, but inside the real desktop shell.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktop = path.resolve(here, '..');
const PORT = process.env.PORT || '8081';
const URL = `http://127.0.0.1:${PORT}`;
const expoCli = path.join(desktop, 'node_modules', 'expo', 'bin', 'cli');
const electronExe = path.join(desktop, 'tools', 'node_modules', 'electron', 'dist', 'electron.exe');
const mainEntry = path.join(desktop, 'electron-app', 'main', 'index.js');

if (!fs.existsSync(electronExe)) {
  console.error('Electron is not installed yet. Run:  npm run tools:install');
  process.exit(1);
}

const children = [];
function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) {
      try {
        child.kill();
      } catch {
        /* already gone */
      }
    }
  }
  process.exit(code);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

const expo = spawn(process.execPath, [expoCli, 'start', '--web', '--port', PORT], {
  cwd: desktop,
  stdio: 'inherit',
  env: { ...process.env, BROWSER: 'none', EXPO_NO_TELEMETRY: '1' },
});
children.push(expo);
expo.on('exit', (code) => {
  console.log(`[dev] expo exited with ${code}`);
  shutdown(code ?? 0);
});

async function waitForServer(timeoutMs = 180_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(URL, { method: 'GET' });
      if (response.ok || response.status === 304) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

const ok = await waitForServer();
if (!ok) {
  console.error('[dev] Expo dev server did not start in time');
  shutdown(1);
}

console.log(`[dev] loading ${URL} in Electron`);
const electronEnv = { ...process.env, SEAFARER_DEV: '1', SEAFARER_DEV_URL: URL };
delete electronEnv.ELECTRON_RUN_AS_NODE;
const electron = spawn(electronExe, [mainEntry], {
  cwd: desktop,
  stdio: 'inherit',
  env: electronEnv,
});
children.push(electron);
electron.on('exit', (code) => shutdown(code ?? 0));
