'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, dialog, shell, BrowserWindow } = require('electron');
const {
  roots,
  ensureDir,
  toFsPath,
  isIgnoredUri,
  allowPathOnce,
  assertReadable,
  assertWritable,
} = require('./paths');

/**
 * expo-file-system (legacy API) replacement.
 *
 * The renderer keeps speaking Expo's async file API; here it is implemented with
 * Node's fs in the privileged process. All writes are confined to the app's own
 * folders, and reads are confined to those folders plus files the user picked in
 * a native dialog.
 */

function info(uri) {
  const filePath = toFsPath(uri);
  if (!filePath || isIgnoredUri(filePath)) {
    return { exists: false, isDirectory: false, uri: String(uri ?? '') };
  }
  try {
    const stat = fs.statSync(filePath);
    return {
      exists: true,
      isDirectory: stat.isDirectory(),
      size: stat.size,
      modificationTime: stat.mtimeMs,
      uri: uri,
    };
  } catch {
    return { exists: false, isDirectory: false, uri: uri };
  }
}

function makeDir(uri, intermediates = true) {
  const filePath = toFsPath(uri);
  assertWritable(filePath);
  ensureDir(filePath);
  if (!intermediates && !fs.existsSync(filePath)) {
    throw new Error('MKDIR_FAILED');
  }
}

function copy(from, to) {
  const source = toFsPath(from);
  const dest = toFsPath(to);
  if (!source || isIgnoredUri(source)) throw new Error('UNSUPPORTED_URI');
  assertReadable(source);
  assertWritable(dest);
  ensureDir(path.dirname(dest));
  fs.copyFileSync(source, dest);
  if (fs.existsSync(dest)) {
    // Make sure the copy is a superset of the source (empty files included).
    const srcSize = fs.statSync(source).size;
    if (fs.statSync(dest).size !== srcSize) {
      fs.writeFileSync(dest, fs.readFileSync(source));
    }
  }
}

function move(from, to) {
  const source = toFsPath(from);
  const dest = toFsPath(to);
  assertReadable(source);
  assertWritable(dest);
  ensureDir(path.dirname(dest));
  try {
    fs.renameSync(source, dest);
  } catch {
    fs.copyFileSync(source, dest);
    fs.unlinkSync(source);
  }
}

function remove(uri, idempotent = true) {
  const filePath = toFsPath(uri);
  if (!filePath || isIgnoredUri(filePath)) return;
  try {
    fs.rmSync(filePath, { recursive: true, force: true });
  } catch (error) {
    if (!idempotent) throw error;
  }
}

function readBase64(uri, position, length) {
  const filePath = toFsPath(uri);
  assertReadable(filePath);
  const start = Number.isFinite(position) && position > 0 ? Number(position) : 0;
  if (Number.isFinite(length) && length > 0) {
    const fd = fs.openSync(filePath, 'r');
    try {
      const buffer = Buffer.alloc(Number(length));
      const read = fs.readSync(fd, buffer, 0, Number(length), start);
      return buffer.subarray(0, read).toString('base64');
    } finally {
      fs.closeSync(fd);
    }
  }
  if (start > 0) {
    const fd = fs.openSync(filePath, 'r');
    try {
      const stat = fs.fstatSync(fd);
      const buffer = Buffer.alloc(Math.max(stat.size - start, 0));
      fs.readSync(fd, buffer, 0, buffer.length, start);
      return buffer.toString('base64');
    } finally {
      fs.closeSync(fd);
    }
  }
  return fs.readFileSync(filePath).toString('base64');
}

function readText(uri) {
  const filePath = toFsPath(uri);
  assertReadable(filePath);
  return fs.readFileSync(filePath, 'utf8');
}

function writeBase64(uri, data) {
  const filePath = toFsPath(uri);
  assertWritable(filePath);
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, Buffer.from(String(data ?? ''), 'base64'));
}

function writeText(uri, data) {
  const filePath = toFsPath(uri);
  assertWritable(filePath);
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, String(data ?? ''), 'utf8');
}

function readDirectory(uri) {
  const filePath = toFsPath(uri);
  assertReadable(filePath);
  return fs.readdirSync(filePath);
}

const MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.gif': 'image/gif',
  '.txt': 'text/plain',
  '.json': 'application/json',
  '.sftk': 'application/octet-stream',
  '.html': 'text/html',
};

function mimeFromName(name) {
  return MIME_BY_EXT[path.extname(String(name || '')).toLowerCase()] ?? 'application/octet-stream';
}

function windowFrom(event) {
  return BrowserWindow.fromWebContents(event.sender);
}

async function pickFiles(event, { filters, multiple = false, title } = {}) {
  const win = windowFrom(event);
  const result = await dialog.showOpenDialog(win, {
    title: title || undefined,
    properties: multiple ? ['openFile', 'multiSelections'] : ['openFile'],
    filters: filters?.length ? filters : undefined,
  });
  if (result.canceled) return null;
  return result.filePaths.map((filePath) => {
    allowPathOnce(filePath);
    let size = 0;
    try {
      size = fs.statSync(filePath).size;
    } catch {
      size = 0;
    }
    const name = path.basename(filePath);
    return {
      uri: filePath,
      name,
      mimeType: mimeFromName(name),
      size,
    };
  });
}

async function saveAs(event, { from, suggestedName, mime } = {}) {
  const win = windowFrom(event);
  const source = toFsPath(from);
  assertReadable(source);
  const downloads = app.getPath('downloads');
  const result = await dialog.showSaveDialog(win, {
    title: 'Save file',
    defaultPath: path.join(downloads, suggestedName || path.basename(source)),
    filters: mime ? [{ name: 'File', extensions: [String(suggestedName || '').split('.').pop() || 'bin'] }] : undefined,
  });
  if (result.canceled || !result.filePath) return { saved: false };
  ensureDir(path.dirname(result.filePath));
  fs.copyFileSync(source, result.filePath);
  return { saved: true, path: result.filePath };
}

/** "Download to the Downloads folder" — the Windows equivalent of MediaStore. */
async function saveToDownloads(event, { from, suggestedName } = {}) {
  const win = windowFrom(event);
  const source = toFsPath(from);
  assertReadable(source);
  const downloads = app.getPath('downloads');
  const base = path.basename(String(suggestedName || 'file'));
  const target = uniquePath(path.join(downloads, base));
  fs.copyFileSync(source, target);
  return { saved: true, path: target, name: path.basename(target) };
}

function uniquePath(target) {
  if (!fs.existsSync(target)) return target;
  const dir = path.dirname(target);
  const ext = path.extname(target);
  const stem = path.basename(target, ext);
  let i = 1;
  let candidate = path.join(dir, `${stem} (${i})${ext}`);
  while (fs.existsSync(candidate)) {
    i += 1;
    candidate = path.join(dir, `${stem} (${i})${ext}`);
  }
  return candidate;
}

async function openExternal(url) {
  const value = String(url ?? '');
  if (!/^https?:\/\//i.test(value)) throw new Error('BLOCKED_URL');
  await shell.openExternal(value);
}

async function openPath(uri) {
  const filePath = toFsPath(uri);
  assertReadable(filePath);
  const error = await shell.openPath(filePath);
  if (error) throw new Error(error);
}

function revealPath(uri) {
  const filePath = toFsPath(uri);
  assertReadable(filePath);
  shell.showItemInFolder(filePath);
}

function exportsBase() {
  return roots().cache;
}

module.exports = {
  info,
  makeDir,
  copy,
  move,
  remove,
  readBase64,
  readText,
  writeBase64,
  writeText,
  readDirectory,
  pickFiles,
  saveAs,
  saveToDownloads,
  openExternal,
  openPath,
  revealPath,
  mimeFromName,
  uniquePath,
  exportsBase,
};
