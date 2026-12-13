'use strict';

const { contextBridge, ipcRenderer } = require('electron');

/** Tiny bridge for the crop / camera windows (no app API is exposed here). */
contextBridge.exposeInMainWorld('mediaHost', {
  getConfig: () => ipcRenderer.invoke('media:config'),
  finish: (payload) => ipcRenderer.send('media:result', payload),
});
