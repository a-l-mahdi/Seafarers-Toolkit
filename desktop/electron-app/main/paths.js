'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { app } = require('electron');

/**
 * Every mutable path of the desktop app lives under the standard Windows
 * per-user application data folder, so an update/uninstall never has to guess.
 *
 *   %APPDATA%\Seafarers Toolkit\
 *     documents\      user attachments (scans, photos, PDFs)  ← "documentDirectory"
 *     exports\        temporary exports (CV PDF, backups)     ← "cacheDirectory"
 *     data\           seafarer.db
 *     settings.json   window bounds
 *     secure-settings.json  DPAPI-encrypted app settings
 */
function roots() {
  const userData = app.getPath('userData');
  return {
    userData,
    documents: path.join(userData, 'documents'),
    // Deliberately NOT named "cache": Chromium keeps userData\Cache itself, and
    // on Windows the two names would resolve to the same folder.
    cache: path.join(userData, 'exports'),
    data: path.join(userData, 'data'),
    settingsFile: path.join(userData, 'settings.json'),
    secureFile: path.join(userData, 'secure-settings.json'),
    dbFile: path.join(userData, 'data', 'seafarer.db'),
  };
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function ensureAppDirs() {
  const r = roots();
  ensureDir(r.documents);
  ensureDir(r.cache);
  ensureDir(r.data);
  return r;
}

/** Filesystem path -> the URI scheme the renderer (and the DB) uses. */
function toFileUri(filePath) {
  return pathToFileURL(filePath).href.replace(/^file:/i, 'sf-file:');
}

/** The app's document directory as an Expo-style URI, always trailing slash. */
function documentDirectory() {
  return `${toFileUri(roots().documents)}/`;
}

function cacheDirectory() {
  return `${toFileUri(roots().cache)}/`;
}

/**
 * Accepts every shape the app (or an Android-era DB row) may hand us:
 * sf-file:///, file:///, a plain "C:\..." path, or a POSIX path.
 */
function toFsPath(uri) {
  if (uri == null) return '';
  let s = String(uri).trim();
  // A crop/print helper may have produced file:// + our own URI; unwrap it.
  s = s.replace(/^file:\/\/(sf-file:.*)$/i, '$1');
  if (/^sf-file:/i.test(s)) {
    const url = new URL(s);
    let pathname = decodeURIComponent(url.pathname);
    // Chrome may serialise `sf-file:///C:/...` as `sf-file://c/...` (drive letter
    // becomes the host). Rebuild the Windows path from either form.
    if (/^[a-z]$/i.test(url.host) && pathname.startsWith('/')) {
      return `${url.host.toUpperCase()}:${pathname}`;
    }
    pathname = pathname.replace(/^\/([A-Za-z]:)/, '$1');
    return pathname;
  }
  if (/^file:\/\//i.test(s)) {
    s = s.slice('file://'.length);
    s = s.replace(/^localhost/i, '');
    try {
      s = decodeURIComponent(s);
    } catch {
      /* keep as-is */
    }
    s = s.replace(/^\/([A-Za-z]:)/, '$1');
    return s;
  }
  if (/^content:\/\//i.test(s)) return s; // not expected on desktop
  return s;
}

const IGNORED_FS_SCHEMES = /^(https?|data|blob):/i;

function isIgnoredUri(uri) {
  return IGNORED_FS_SCHEMES.test(String(uri ?? ''));
}

/** Windows is case-insensitive; resolve and compare with separators normalised. */
function normalizeForCompare(p) {
  return path.resolve(p).replace(/[\\/]+$/, '').toLowerCase();
}

function isInside(child, parent) {
  const c = normalizeForCompare(child);
  const p = normalizeForCompare(parent);
  return c === p || c.startsWith(`${p}${path.sep}`);
}

/** Read-only allow-list for paths the user explicitly picked in a dialog. */
const pickedPaths = new Set();

function allowPathOnce(filePath) {
  pickedPaths.add(normalizeForCompare(filePath));
  return filePath;
}

function assertReadable(filePath) {
  if (!filePath) throw new Error('EMPTY_PATH');
  if (isIgnoredUri(filePath)) throw new Error('UNSUPPORTED_URI');
  const r = roots();
  // The default per-user data folder is always readable (the same Windows user
  // may run a second profile, e.g. during QA, whose database references it).
  const sharedAppData = path.join(app.getPath('appData'), 'Seafarers Toolkit');
  if (
    isInside(filePath, r.userData) ||
    isInside(filePath, sharedAppData) ||
    isInside(filePath, r.documents) ||
    isInside(filePath, r.cache) ||
    pickedPaths.has(normalizeForCompare(filePath))
  ) {
    return;
  }
  throw new Error(`ACCESS_DENIED: ${filePath}`);
}

function assertWritable(filePath) {
  if (!filePath) throw new Error('EMPTY_PATH');
  if (isIgnoredUri(filePath)) throw new Error('UNSUPPORTED_URI');
  const r = roots();
  if (isInside(filePath, r.documents) || isInside(filePath, r.cache) || isInside(filePath, r.data)) return;
  throw new Error(`WRITE_DENIED: ${filePath}`);
}

module.exports = {
  roots,
  ensureDir,
  ensureAppDirs,
  toFileUri,
  documentDirectory,
  cacheDirectory,
  toFsPath,
  isIgnoredUri,
  isInside,
  allowPathOnce,
  assertReadable,
  assertWritable,
};
