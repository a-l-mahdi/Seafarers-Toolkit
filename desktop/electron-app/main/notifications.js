'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { Notification, BrowserWindow } = require('electron');
const { roots } = require('./paths');

/**
 * expo-notifications replacement for Windows.
 *
 * The app only uses *local* notifications: it asks for future reminders and for
 * banners that should appear immediately. That maps 1:1 onto a small scheduler in
 * the main process plus Electron's Notification API (Windows toast). Clicking a
 * toast sends the same `NotificationResponse` shape expo-notifications emits, so
 * the app's navigation logic is untouched.
 */

const MAX_TIMEOUT = 2 ** 31 - 1;

const scheduled = new Map(); // identifier -> { identifier, content, date }
const timers = new Map(); // identifier -> Timeout
const presented = new Map(); // identifier -> record
let lastResponse = null;
let persistedFile = null;

function file() {
  if (persistedFile) return persistedFile;
  persistedFile = path.join(roots().userData, 'notifications.json');
  return persistedFile;
}

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(file(), 'utf8'));
    for (const entry of raw.scheduled ?? []) {
      if (entry?.identifier && Number.isFinite(entry.date)) {
        scheduled.set(entry.identifier, entry);
        arm(entry);
      }
    }
  } catch {
    /* first run */
  }
}

function persist() {
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify({ version: 1, scheduled: [...scheduled.values()] }, null, 2), 'utf8');
  } catch (error) {
    console.error('[notifications] persist failed', error);
  }
}

function dispatch(channel, payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed() && !win.webContents.isDestroyed()) {
      try {
        win.webContents.send(channel, payload);
      } catch {
        /* window closing */
      }
    }
  }
}

function notificationPayload(record) {
  return {
    date: new Date(record.shownAt ?? Date.now()).toISOString(),
    request: {
      identifier: record.identifier,
      content: {
        title: record.content?.title ?? '',
        body: record.content?.body ?? '',
        data: record.content?.data ?? {},
        sound: record.content?.sound ?? 'default',
      },
      trigger: { type: 'date', date: new Date(record.date).toISOString() },
    },
  };
}

function present(record) {
  const payload = notificationPayload(record);
  presented.set(record.identifier, { ...record, shownAt: Date.now() });

  if (Notification.isSupported()) {
    try {
      const n = new Notification({
        title: payload.request.content.title,
        body: payload.request.content.body,
        silent: false,
        timeoutType: 'default',
      });
      n.on('click', () => {
        lastResponse = { actionIdentifier: 'expo.modules.notifications.actions.DEFAULT', notification: payload };
        dispatch('notification:response', lastResponse);
      });
      n.show();
    } catch (error) {
      console.error('[notifications] show failed', error);
    }
  }

  dispatch('notification:received', payload);
  return payload;
}

function fire(entry) {
  timers.delete(entry.identifier);
  if (!scheduled.has(entry.identifier)) return;
  scheduled.delete(entry.identifier);
  persist();
  present({ ...entry, date: entry.date, shownAt: Date.now() });
}

function arm(entry) {
  if (!entry || !Number.isFinite(entry.date)) return;
  const existing = timers.get(entry.identifier);
  if (existing) clearTimeout(existing);
  const delay = Math.max(0, entry.date - Date.now());
  if (delay > MAX_TIMEOUT) {
    // Re-arm in chunks so reminders months away still fire correctly.
    const timer = setTimeout(() => arm(entry), MAX_TIMEOUT);
    timers.set(entry.identifier, timer);
    return;
  }
  const timer = setTimeout(() => fire(entry), delay);
  timers.set(entry.identifier, timer);
}

function schedule({ identifier, content, trigger }) {
  const date = Number(trigger?.date ?? trigger?.value ?? trigger?.timestamp ?? 0);
  const when = Number.isFinite(date) ? date : Date.now();
  const entry = {
    identifier,
    content: content ?? {},
    date: when,
  };
  scheduled.set(identifier, entry);
  persist();
  arm(entry);
  return identifier;
}

function cancel(identifier) {
  const timer = timers.get(identifier);
  if (timer) clearTimeout(timer);
  timers.delete(identifier);
  scheduled.delete(identifier);
  persist();
}

function getAllScheduled() {
  return [...scheduled.values()]
    .sort((a, b) => a.date - b.date)
    .map((entry) => ({
      identifier: entry.identifier,
      content: entry.content,
      trigger: { type: 'date', date: new Date(entry.date).toISOString() },
    }));
}

function getPresented() {
  return [...presented.values()].map((record) => notificationPayload(record));
}

function dismiss(identifier) {
  presented.delete(identifier);
}

function dismissAll() {
  presented.clear();
}

function getLastResponse() {
  return lastResponse;
}

/** Test/QA hook: show one banner immediately. */
function showNow({ title, body, data }) {
  return present({ identifier: `test@${Date.now()}`, content: { title, body, data }, date: Date.now() });
}

function init() {
  load();
}

module.exports = {
  init,
  schedule,
  cancel,
  getAllScheduled,
  getPresented,
  dismiss,
  dismissAll,
  getLastResponse,
  showNow,
};
