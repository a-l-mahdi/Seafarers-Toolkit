/** Builds the Windows installer: Expo web export -> electron-builder (NSIS). */
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktop = path.resolve(here, '..');
const isDir = process.argv.includes('--dir');
const skipExport = process.argv.includes('--skip-export');

const builderCli = path.join(desktop, 'tools', 'node_modules', 'electron-builder', 'cli.js');
if (!fs.existsSync(builderCli)) {
  console.error('electron-builder is not installed yet. Run:  npm run tools:install');
  process.exit(1);
}

const env = {
  ...process.env,
  EXPO_NO_TELEMETRY: '1',
  ELECTRON_MIRROR: process.env.ELECTRON_MIRROR || 'https://npmmirror.com/mirrors/electron/',
  ELECTRON_BUILDER_BINARIES_MIRROR:
    process.env.ELECTRON_BUILDER_BINARIES_MIRROR || 'https://npmmirror.com/mirrors/electron-builder-binaries/',
  npm_config_registry: process.env.npm_config_registry || 'https://registry.npmmirror.com',
};

function run(command, args, label) {
  return new Promise((resolve, reject) => {
    console.log(`\n▶ ${label}`);
    const child = spawn(command, args, { cwd: desktop, stdio: 'inherit', env });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${label} failed (${code})`))));
  });
}

const icon = path.join(desktop, 'build', 'icon.ico');
await run(process.execPath, [path.join(desktop, 'scripts', 'generate-icon.mjs')], 'Generate app icon');
fs.copyFileSync(icon, path.join(desktop, 'electron-app', 'assets', 'icon.ico'));

if (!skipExport) {
  await run(
    process.execPath,
    [
      path.join(desktop, 'node_modules', 'expo', 'bin', 'cli'),
      'export',
      '--platform',
      'web',
      '--output-dir',
      'electron-app/renderer',
      '--clear',
    ],
    'Export the React Native app for web (Metro)',
  );
}

await run(
  process.execPath,
  [builderCli, '--win', 'nsis', ...(isDir ? ['--dir'] : []), '--config', 'electron-builder.yml'],
  isDir ? 'Package unpacked app' : 'Build the NSIS installer',
);

if (!isDir) {
  const release = path.join(desktop, 'release');
  const setups = fs.existsSync(release)
    ? fs.readdirSync(release).filter((name) => name.toLowerCase().endsWith('.exe'))
    : [];
  console.log('\n✅ Installer ready:');
  for (const name of setups) console.log(`   ${path.join(release, name)}`);
}
