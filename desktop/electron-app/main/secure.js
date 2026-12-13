'use strict';

const fs = require('node:fs');
const { app, safeStorage } = require('electron');
const { roots } = require('./paths');

/**
 * expo-secure-store replacement.
 *
 * On Windows the native equivalent of the Android Keystore is DPAPI, which is
 * what Electron's safeStorage wraps. Values are encrypted per Windows user, are
 * unreadable by other accounts, and survive app updates (the file lives in
 * %APPDATA%, not in the install folder). If DPAPI is unavailable the value is
 * stored as plain JSON so the app still works — never worse than a settings file.
 */
let cache = null;

function load() {
  if (cache) return cache;
  const file = roots().secureFile;
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const map = {};
    for (const [key, entry] of Object.entries(raw.values ?? {})) {
      if (entry?.enc && safeStorage.isEncryptionAvailable()) {
        try {
          map[key] = safeStorage.decryptString(Buffer.from(entry.value, 'base64'));
        } catch {
          map[key] = null;
        }
      } else {
        map[key] = entry?.value ?? null;
      }
    }
    cache = map;
  } catch {
    cache = {};
  }
  return cache;
}

function persist() {
  const map = load();
  const values = {};
  for (const [key, value] of Object.entries(map)) {
    if (value == null) continue;
    if (safeStorage.isEncryptionAvailable()) {
      values[key] = { enc: true, value: safeStorage.encryptString(String(value)).toString('base64') };
    } else {
      values[key] = { enc: false, value: String(value) };
    }
  }
  fs.mkdirSync(roots().userData, { recursive: true });
  fs.writeFileSync(roots().secureFile, JSON.stringify({ version: 1, values }, null, 2), 'utf8');
}

function getItem(key) {
  const value = load()[key];
  return value == null ? null : String(value);
}

function setItem(key, value) {
  load()[key] = String(value);
  persist();
}

function removeItem(key) {
  delete load()[key];
  persist();
}

/** Values the bootstrap needs before the first paint (synchronously). */
function bootstrapSettings() {
  try {
    const raw = getItem('app.settings.v1');
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

module.exports = { getItem, setItem, removeItem, bootstrapSettings, isAvailable: () => true, app };
