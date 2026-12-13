'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { BrowserWindow } = require('electron');
const { roots, ensureDir, toFileUri, toFsPath } = require('./paths');

/**
 * expo-print replacement.
 *
 * The CV is a self-contained A4 HTML page (images are already data: URIs), so the
 * faithful desktop equivalent is Chromium itself: a hidden BrowserWindow renders
 * that exact HTML and printToPDF writes the same layout to a real PDF file. No
 * re-layout, no second rendering pipeline — the pixels come from the same engine
 * that displays the app.
 */
async function printToPdf(html) {
  const cache = ensureDir(roots().cache);
  const htmlPath = path.join(cache, `print-${Date.now()}.html`);
  const pdfPath = path.join(cache, `Seafarer-CV-${Date.now()}.pdf`);
  fs.writeFileSync(htmlPath, String(html ?? ''), 'utf8');

  const win = new BrowserWindow({
    show: false,
    width: 794,
    height: 1123,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      offscreen: true,
      spellcheck: false,
    },
  });

  try {
    const loaded = new Promise((resolve, reject) => {
      win.webContents.once('did-finish-load', resolve);
      win.webContents.once('did-fail-load', (_e, code, desc) => reject(new Error(`PRINT_LOAD_FAILED ${code} ${desc}`)));
    });
    await win.loadFile(htmlPath);
    await loaded;
    const buffer = await win.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      pageSize: 'A4',
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    fs.writeFileSync(pdfPath, buffer);
    return { uri: toFileUri(pdfPath), path: pdfPath };
  } finally {
    try {
      win.destroy();
    } catch {
      /* already gone */
    }
    try {
      fs.unlinkSync(htmlPath);
    } catch {
      /* best effort */
    }
  }
}

module.exports = { printToPdf, toFsPath };
