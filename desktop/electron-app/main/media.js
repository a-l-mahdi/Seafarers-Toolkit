'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { BrowserWindow } = require('electron');
const { roots, ensureDir, toFileUri, toFsPath, assertReadable } = require('./paths');

/**
 * Camera and image-crop windows — the Windows replacements for
 * react-native-image-crop-picker (uCrop) and react-native-image-picker's camera.
 *
 * They are real native-style modal windows: a live webcam preview for capture, and
 * an interactive pan/zoom cropper for the crop step. Both hand back a real image
 * file, exactly like the Android libraries did.
 */
const configs = new Map(); // webContents id -> { kind, ... }
const pending = new Map(); // webContents id -> { resolve, kind }

const assetsDir = path.join(__dirname, '..', 'assets');
const mediaPreload = path.join(__dirname, '..', 'preload', 'media.js');

function openModal(kind, config, parent) {
  return new Promise((resolve) => {
    const isCrop = kind === 'crop';
    const win = new BrowserWindow({
      parent: parent && !parent.isDestroyed() ? parent : undefined,
      modal: !!parent,
      show: false,
      resizable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      title: isCrop ? 'Crop image' : 'Camera',
      backgroundColor: '#05080D',
      width: isCrop ? 900 : 760,
      height: isCrop ? 700 : 620,
      webPreferences: {
        preload: mediaPreload,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        spellcheck: false,
      },
    });

    const id = win.webContents.id;
    configs.set(id, { kind, ...config });
    pending.set(id, { resolve, kind });

    win.once('ready-to-show', () => win.show());
    win.on('closed', () => {
      configs.delete(id);
      const p = pending.get(id);
      if (p) {
        pending.delete(id);
        p.resolve({ canceled: true });
      }
    });

    win.loadFile(path.join(assetsDir, isCrop ? 'cropper.html' : 'camera.html'));
  });
}

async function crop(parent, { uri, aspect }) {
  const sourcePath = toFsPath(uri);
  assertReadable(sourcePath);
  const ext = path.extname(sourcePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const base64 = fs.readFileSync(sourcePath).toString('base64');
  return openModal('crop', { source: `data:${mime};base64,${base64}`, aspect: aspect ?? null }, parent);
}

async function camera(parent) {
  return openModal('camera', {}, parent);
}

function getConfig(webContentsId) {
  return configs.get(webContentsId) ?? null;
}

function finish(webContentsId, payload) {
  const p = pending.get(webContentsId);
  if (!p) return;
  pending.delete(webContentsId);
  const win = BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.webContents.id === webContentsId);
  if (payload?.canceled || !payload?.dataUrl) {
    if (win) win.destroy();
    p.resolve({ canceled: true });
    return;
  }
  const [, base64] = String(payload.dataUrl).split(',');
  const cache = ensureDir(roots().cache);
  const out = path.join(cache, `${p.kind}-${Date.now()}.png`);
  fs.writeFileSync(out, Buffer.from(base64 ?? '', 'base64'));
  if (win) win.destroy();
  p.resolve({ canceled: false, path: out, uri: toFileUri(out) });
}

module.exports = { crop, camera, getConfig, finish, finishIfPending: (id) => pending.has(id) };
