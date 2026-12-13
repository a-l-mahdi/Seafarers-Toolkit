'use strict';

const { contextBridge, ipcRenderer } = require('electron');

/**
 * The only bridge between the renderer and the privileged process.
 *
 * - No `ipcRenderer` object is exposed, only named operations.
 * - Context isolation + sandbox are on, so renderer code can never reach Node.
 * - The synchronous bootstrap read is tiny (text direction + folders) and must be
 *   available before the first paint so RTL is correct from frame one.
 */
const boot = ipcRenderer.sendSync('bootstrap:get');

function subscribe(channel, callback) {
  if (typeof callback !== 'function') return { remove: () => undefined };
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return { remove: () => ipcRenderer.removeListener(channel, listener) };
}

const invoke = (channel, payload) => ipcRenderer.invoke(channel, payload);

const api = {
  boot,
  isDesktop: true,
  db: {
    open: (name) => invoke('db:open', { name }),
    exec: (sql) => invoke('db:exec', { sql }),
    all: (sql, params) => invoke('db:all', { sql, params }),
    first: (sql, params) => invoke('db:first', { sql, params }),
    run: (sql, params) => invoke('db:run', { sql, params }),
    begin: () => invoke('db:begin'),
    commit: () => invoke('db:commit'),
    rollback: () => invoke('db:rollback'),
    flush: () => invoke('db:flush'),
  },
  fs: {
    getInfo: (uri) => invoke('fs:getInfo', { uri }),
    makeDir: (uri, intermediates) => invoke('fs:makeDir', { uri, intermediates }),
    copy: (from, to) => invoke('fs:copy', { from, to }),
    move: (from, to) => invoke('fs:move', { from, to }),
    remove: (uri, idempotent) => invoke('fs:delete', { uri, idempotent }),
    readBase64: (uri, position, length) => invoke('fs:readBase64', { uri, position, length }),
    readText: (uri) => invoke('fs:readText', { uri }),
    writeBase64: (uri, data) => invoke('fs:writeBase64', { uri, data }),
    writeText: (uri, data) => invoke('fs:writeText', { uri, data }),
    readDirectory: (uri) => invoke('fs:readDirectory', { uri }),
    pickFiles: (options) => invoke('fs:pickFiles', options),
    pickDirectory: () => invoke('fs:pickDirectory'),
    saveAs: (options) => invoke('fs:saveAs', options),
    saveToDownloads: (options) => invoke('fs:saveToDownloads', options),
    openExternal: (url) => invoke('fs:openExternal', { url }),
    openPath: (uri) => invoke('fs:openPath', { uri }),
    previewPath: (uri, name) => invoke('fs:previewPath', { uri, name }),
    revealPath: (uri) => invoke('fs:revealPath', { uri }),
  },
  secure: {
    get: (key) => invoke('secure:get', { key }),
    set: (key, value) => invoke('secure:set', { key, value }),
    remove: (key) => invoke('secure:remove', { key }),
  },
  notifications: {
    schedule: (payload) => invoke('notif:schedule', payload),
    cancel: (identifier) => invoke('notif:cancel', { identifier }),
    getAll: () => invoke('notif:getAll'),
    getPresented: () => invoke('notif:getPresented'),
    dismiss: (identifier) => invoke('notif:dismiss', { identifier }),
    dismissAll: () => invoke('notif:dismissAll'),
    lastResponse: () => invoke('notif:lastResponse'),
    test: (payload) => invoke('notif:test', payload),
    onResponse: (callback) => subscribe('notification:response', callback),
    onReceived: (callback) => subscribe('notification:received', callback),
  },
  media: {
    crop: (uri, aspect) => invoke('media:crop', { uri, aspect }),
    camera: () => invoke('media:camera'),
  },
  print: {
    pdf: (html) => invoke('print:pdf', { html }),
  },
  windowControls: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    getState: () => ipcRenderer.invoke('window:state'),
    onState: (callback) => subscribe('window:state', callback),
  },
  app: {
    reload: () => invoke('app:reload'),
    restart: () => invoke('app:restart'),
    clearData: () => invoke('app:clearData'),
    info: () => invoke('app:info'),
    openUserData: () => invoke('app:openUserData'),
    confirm: (payload) => invoke('app:confirm', payload),
    log: (level, args) => ipcRenderer.send('renderer:log', { level, args }),
  },
};

contextBridge.exposeInMainWorld('__SEAFARER_BOOT__', boot);
contextBridge.exposeInMainWorld('seafarer', api);
