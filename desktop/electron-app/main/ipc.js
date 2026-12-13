'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, ipcMain, dialog, BrowserWindow, shell, screen } = require('electron');
const paths = require('./paths');
const db = require('./db');
const files = require('./fsbridge');
const secure = require('./secure');
const notifications = require('./notifications');
const printing = require('./printing');
const media = require('./media');

/**
 * The entire renderer <-> main contract.
 *
 * Every handler is registered explicitly (never a passthrough on an arbitrary
 * channel name), validates its arguments, and touches only the paths/APIs the
 * feature actually needs.
 */
function register(getMainWindow) {
  // ---------------------------------------------------------------- bootstrap
  // sendSync: the renderer must know the text direction before its first paint.
  ipcMain.on('bootstrap:get', (event) => {
    const settings = secure.bootstrapSettings() ?? {};
    const locale = typeof settings.locale === 'string' ? settings.locale : 'fa';
    event.returnValue = {
      rtl: locale === 'fa' || locale === 'ar' || locale === 'he',
      locale,
      theme: settings.theme ?? 'system',
      calendar: settings.calendar ?? 'jalali',
      documentDirectory: paths.documentDirectory(),
      cacheDirectory: paths.cacheDirectory(),
      platform: process.platform,
      version: app.getVersion(),
      userData: paths.roots().userData,
    };
  });

  // ---------------------------------------------------------------- database
  ipcMain.handle('db:open', async (_event, payload) => {
    await db.open(payload?.name ?? 'seafarer.db');
    return { opened: true };
  });
  ipcMain.handle('db:exec', (_event, payload) => {
    db.exec(payload?.sql ?? '');
    return { ok: true };
  });
  ipcMain.handle('db:all', (_event, payload) => db.all(payload?.sql ?? '', payload?.params));
  ipcMain.handle('db:first', (_event, payload) => db.first(payload?.sql ?? '', payload?.params));
  ipcMain.handle('db:run', (_event, payload) => db.run(payload?.sql ?? '', payload?.params));
  ipcMain.handle('db:begin', () => {
    db.begin();
    return { ok: true };
  });
  ipcMain.handle('db:commit', () => {
    db.commit();
    return { ok: true };
  });
  ipcMain.handle('db:rollback', () => {
    db.rollback();
    return { ok: true };
  });
  ipcMain.handle('db:flush', () => {
    db.flush();
    return { ok: true };
  });

  // ---------------------------------------------------------------- filesystem
  ipcMain.handle('fs:getInfo', (_event, payload) => files.info(payload?.uri));
  ipcMain.handle('fs:makeDir', (_event, payload) => {
    files.makeDir(payload?.uri, payload?.intermediates !== false);
    return { ok: true };
  });
  ipcMain.handle('fs:copy', (_event, payload) => {
    files.copy(payload?.from, payload?.to);
    return { ok: true };
  });
  ipcMain.handle('fs:move', (_event, payload) => {
    files.move(payload?.from, payload?.to);
    return { ok: true };
  });
  ipcMain.handle('fs:delete', (_event, payload) => {
    files.remove(payload?.uri, payload?.idempotent !== false);
    return { ok: true };
  });
  ipcMain.handle('fs:readBase64', (_event, payload) =>
    files.readBase64(payload?.uri, payload?.position, payload?.length),
  );
  ipcMain.handle('fs:readText', (_event, payload) => files.readText(payload?.uri));
  ipcMain.handle('fs:writeBase64', (_event, payload) => {
    files.writeBase64(payload?.uri, payload?.data);
    return { ok: true };
  });
  ipcMain.handle('fs:writeText', (_event, payload) => {
    files.writeText(payload?.uri, payload?.data);
    return { ok: true };
  });
  ipcMain.handle('fs:readDirectory', (_event, payload) => files.readDirectory(payload?.uri));
  ipcMain.handle('fs:pickFiles', (event, payload) => files.pickFiles(event, payload));
  ipcMain.handle('fs:saveAs', (event, payload) => files.saveAs(event, payload));
  ipcMain.handle('fs:saveToDownloads', (event, payload) => files.saveToDownloads(event, payload));
  ipcMain.handle('fs:openExternal', async (_event, payload) => {
    await files.openExternal(payload?.url);
    return { ok: true };
  });
  ipcMain.handle('fs:openPath', async (_event, payload) => {
    await files.openPath(payload?.uri);
    return { ok: true };
  });
  // In-app preview window: Chromium renders PDFs natively, so an attached PDF
  // opens in a titled child window instead of leaving the app.
  ipcMain.handle('fs:previewPath', async (event, payload) => {
    const filePath = paths.toFsPath(String(payload?.uri ?? ''));
    paths.assertReadable(filePath);
    const parent = BrowserWindow.fromWebContents(event.sender) ?? getMainWindow() ?? undefined;
    const area = screen.getPrimaryDisplay().workAreaSize;
    const preview = new BrowserWindow({
      width: Math.min(980, Math.max(520, area.width - 80)),
      height: Math.min(900, Math.max(420, area.height - 80)),
      minWidth: 420,
      minHeight: 360,
      parent,
      title: String(payload?.name || path.basename(filePath)),
      backgroundColor: '#525659',
      autoHideMenuBar: true,
      show: false,
    });
    preview.setMenu(null);
    // The PDF viewer tries to title the window with the file name; keep the
    // friendly attachment name passed by the app.
    preview.on('page-title-updated', (event) => event.preventDefault());
    preview.once('ready-to-show', () => preview.show());
    await preview.loadURL(paths.toFileUri(filePath));
    return { ok: true };
  });
  ipcMain.handle('fs:revealPath', (_event, payload) => {
    files.revealPath(payload?.uri);
    return { ok: true };
  });
  ipcMain.handle('fs:pickDirectory', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
    if (result.canceled || !result.filePaths[0]) return null;
    paths.allowPathOnce(result.filePaths[0]);
    return { uri: result.filePaths[0], name: path.basename(result.filePaths[0]) };
  });

  // ---------------------------------------------------------------- secure store
  ipcMain.handle('secure:get', (_event, payload) => secure.getItem(String(payload?.key ?? '')));
  ipcMain.handle('secure:set', (_event, payload) => {
    secure.setItem(String(payload?.key ?? ''), String(payload?.value ?? ''));
    return { ok: true };
  });
  ipcMain.handle('secure:remove', (_event, payload) => {
    secure.removeItem(String(payload?.key ?? ''));
    return { ok: true };
  });

  // ---------------------------------------------------------------- notifications
  ipcMain.handle('notif:schedule', (_event, payload) => notifications.schedule(payload));
  ipcMain.handle('notif:cancel', (_event, payload) => {
    notifications.cancel(String(payload?.identifier ?? ''));
    return { ok: true };
  });
  ipcMain.handle('notif:getAll', () => notifications.getAllScheduled());
  ipcMain.handle('notif:getPresented', () => notifications.getPresented());
  ipcMain.handle('notif:dismiss', (_event, payload) => {
    notifications.dismiss(String(payload?.identifier ?? ''));
    return { ok: true };
  });
  ipcMain.handle('notif:dismissAll', () => {
    notifications.dismissAll();
    return { ok: true };
  });
  ipcMain.handle('notif:lastResponse', () => notifications.getLastResponse());
  ipcMain.handle('notif:test', (_event, payload) =>
    notifications.showNow({
      title: payload?.title ?? 'Seafarers Toolkit',
      body: payload?.body ?? 'Test notification',
      data: payload?.data ?? {},
    }),
  );

  // ---------------------------------------------------------------- print / media
  ipcMain.handle('print:pdf', async (_event, payload) => printing.printToPdf(payload?.html ?? ''));
  ipcMain.handle('media:crop', async (event, payload) => {
    const parent = BrowserWindow.fromWebContents(event.sender);
    return media.crop(parent, { uri: payload?.uri, aspect: payload?.aspect ?? null });
  });
  ipcMain.handle('media:camera', async (event) => {
    const parent = BrowserWindow.fromWebContents(event.sender);
    return media.camera(parent);
  });
  ipcMain.handle('media:config', (event) => media.getConfig(event.sender.id));
  ipcMain.on('media:result', (event, payload) => media.finish(event.sender.id, payload));

  // ---------------------------------------------------------------- window chrome
  ipcMain.handle('window:minimize', () => {
    getMainWindow()?.minimize();
    return { ok: true };
  });
  ipcMain.handle('window:toggle-maximize', () => {
    const win = getMainWindow();
    if (!win) return { ok: true };
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
    return { ok: true };
  });
  ipcMain.handle('window:close', () => {
    getMainWindow()?.close();
    return { ok: true };
  });
  ipcMain.handle('window:state', () => {
    const win = getMainWindow();
    if (!win) return { maximized: false, fullScreen: false, focused: false };
    return { maximized: win.isMaximized(), fullScreen: win.isFullScreen(), focused: win.isFocused() };
  });

  // ---------------------------------------------------------------- app shell
  // The layout and the Settings screen both ask for a reload on a language
  // change; collapse those into a single restart.
  let reloadTimer = null;

  ipcMain.handle('app:reload', () => {
    const win = getMainWindow();
    if (!win) return { ok: true };
    // Reloading the current URL would make that screen the first history entry
    // (back then has nowhere to go). Loading the root restarts the app like
    // Android's Updates.reloadAsync; the renderer restores the screen on top of
    // home afterwards.
    const startUrl = process.env.SEAFARER_DEV_URL || 'app://bundle/';
    if (reloadTimer) clearTimeout(reloadTimer);
    // Give the settings write that triggered this reload a moment to land, so
    // the reloaded app boots with the newly chosen language.
    reloadTimer = setTimeout(() => {
      reloadTimer = null;
      if (win.isDestroyed()) return;
      try {
        win.webContents.navigationHistory.clear();
      } catch {
        /* older Electron: loadURL alone still starts at the root route */
      }
      win.loadURL(startUrl);
    }, 350);
    return { ok: true };
  });
  ipcMain.handle('app:restart', () => {
    app.relaunch();
    app.exit(0);
    return { ok: true };
  });
  // "Clear data": close the database, remove every piece of app data (database,
  // documents, exports, settings, notifications) and relaunch like a fresh install.
  ipcMain.handle('app:clearData', async () => {
    const r = paths.roots();
    try {
      db.close();
    } catch (error) {
      console.error('[app] closing the database for clear-data failed', error);
    }
    const targets = [
      r.data,
      r.documents,
      r.cache,
      r.settingsFile,
      r.secureFile,
      path.join(r.userData, 'notifications.json'),
    ];
    for (const target of targets) {
      try {
        fs.rmSync(target, { recursive: true, force: true });
      } catch (error) {
        console.error('[app] could not remove', target, error);
        throw error;
      }
    }
    paths.ensureAppDirs();
    setTimeout(() => {
      app.relaunch();
      app.exit(0);
    }, 400);
    return { ok: true };
  });
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    electron: process.versions.electron,
    userData: paths.roots().userData,
  }));
  ipcMain.handle('app:openUserData', async () => {
    await shell.openPath(paths.roots().userData);
    return { ok: true };
  });
  ipcMain.handle('app:confirm', async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showMessageBox(win, {
      type: payload?.type === 'danger' ? 'warning' : 'question',
      title: payload?.title ?? '',
      message: payload?.message ?? '',
      detail: payload?.detail ?? undefined,
      buttons: payload?.buttons ?? ['OK', 'Cancel'],
      defaultId: 0,
      cancelId: (payload?.buttons?.length ?? 2) - 1,
      noLink: true,
    });
    return { response: result.response };
  });

  // Keep logs in the terminal while developing.
  ipcMain.on('renderer:log', (_event, payload) => {
    const level = payload?.level ?? 'log';
    const args = Array.isArray(payload?.args) ? payload.args : [payload?.message];
    console.log(`[renderer:${level}]`, ...args);
  });
}

module.exports = { register };
