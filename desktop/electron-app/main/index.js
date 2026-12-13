'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, Menu, shell, screen, session, nativeImage } = require('electron');
const paths = require('./paths');
const protocolBridge = require('./protocol');
const ipc = require('./ipc');
const db = require('./db');
const notifications = require('./notifications');

const IS_DEV = !!process.env.SEAFARER_DEV;
const DEV_URL = process.env.SEAFARER_DEV_URL || '';
const APP_ID = 'com.marine.seafarerstoolkit';

let mainWindow = null;
let quitting = false;

/**
 * The window icon must be a real file outside app.asar: Windows loads it through
 * the native shell, which cannot mount asar paths reliably (a failure there makes
 * the taskbar fall back to the default Electron icon). electron-builder copies
 * build/icon.ico to resources/icon.ico via `extraResources`.
 */
const APP_ICON = app.isPackaged
  ? path.join(process.resourcesPath, 'icon.ico')
  : path.join(__dirname, '..', 'assets', 'icon.ico');

/** Window/taskbar icon: a plain PNG avoids Windows' picky PNG-in-ICO handling. */
function windowIcon() {
  const png = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(__dirname, '..', '..', 'build', 'icon-sizes', 'icon-256.png');
  try {
    const image = nativeImage.createFromPath(png);
    if (!image.isEmpty()) return image;
  } catch {
    /* fall through to ICO */
  }
  return APP_ICON;
}

/**
 * Windows identifies an app's toasts (and often its taskbar button) by an
 * AppUserModelID that is registered through a Start Menu shortcut. The NSIS
 * shortcut carried no AUMID, so notifications were attributed to "Electron".
 * Write our own shortcut once, with the id and the app icon.
 */
function ensureStartMenuShortcut() {
  if (!app.isPackaged) return;
  try {
    const programs = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
    const shortcut = path.join(programs, 'Seafarers Toolkit.lnk');
    const marker = path.join(app.getPath('userData'), '.shortcut-aumid-v1');
    if (fs.existsSync(shortcut) && fs.existsSync(marker)) return;
    fs.mkdirSync(programs, { recursive: true });
    const ok = shell.writeShortcutLink(shortcut, 'replace', {
      target: process.execPath,
      cwd: path.dirname(process.execPath),
      description: 'Seafarers Toolkit',
      icon: process.execPath,
      iconIndex: 0,
      appUserModelId: APP_ID,
    });
    if (ok) {
      fs.writeFileSync(marker, new Date().toISOString(), 'utf8');
      console.log('[notifications] Start Menu shortcut registered with AUMID');
    } else {
      console.error('[notifications] could not write Start Menu shortcut');
    }
  } catch (error) {
    console.error('[notifications] shortcut registration failed', error);
  }
}

app.setAppUserModelId(APP_ID);
app.setName('Seafarers Toolkit');

// Windows subpixel (LCD) text cannot be composited correctly on translucent
// layers; Chromium then leaves faint "ghost" glyphs behind the floating tab bar.
// Grayscale antialiasing renders those surfaces cleanly.
app.commandLine.appendSwitch('disable-lcd-text');

protocolBridge.registerSchemes();

// Two copies writing the same database is the one thing that could corrupt data.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
}

function readWindowState() {
  try {
    const raw = JSON.parse(fs.readFileSync(paths.roots().settingsFile, 'utf8'));
    return raw.window ?? null;
  } catch {
    return null;
  }
}

function writeWindowState(state) {
  try {
    const file = paths.roots().settingsFile;
    let current = {};
    try {
      current = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      current = {};
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ ...current, window: state }, null, 2), 'utf8');
  } catch (error) {
    console.error('[window] could not save bounds', error);
  }
}

function defaultBounds() {
  const area = screen.getPrimaryDisplay().workAreaSize;
  // Fit every display: large monitors get a roomy window, small laptops a
  // window that still leaves the taskbar and a margin visible.
  const width = Math.min(1560, Math.max(780, Math.floor(area.width * 0.8)), Math.max(area.width - 24, 680));
  const height = Math.min(940, Math.max(580, Math.floor(area.height * 0.88)), Math.max(area.height - 48, 500));
  return {
    width,
    height,
    x: Math.floor((area.width - width) / 2),
    y: Math.floor((area.height - height) / 2),
  };
}

function boundsAreVisible(state) {
  if (!state || !Number.isFinite(state.x) || !Number.isFinite(state.y)) return false;
  return screen.getAllDisplays().some((display) => {
    const area = display.workArea;
    return (
      state.x >= area.x - 50 &&
      state.y >= area.y - 50 &&
      state.x < area.x + area.width - 100 &&
      state.y < area.y + area.height - 100
    );
  });
}

function createWindow() {
  const saved = readWindowState();
  const bounds = boundsAreVisible(saved) ? { ...defaultBounds(), ...saved } : defaultBounds();
  // Keep saved bounds usable on the current monitor (and never larger than it).
  const area = screen.getPrimaryDisplay().workAreaSize;
  bounds.width = Math.min(Math.max(bounds.width, 720), Math.max(area.width - 16, 640));
  bounds.height = Math.min(Math.max(bounds.height, 520), Math.max(area.height - 32, 480));

  mainWindow = new BrowserWindow({
    ...bounds,
    // Compact rail below 1120px keeps the content usable on small laptops.
    minWidth: 720,
    minHeight: 520,
    show: false,
    title: 'Seafarers Toolkit',
    // Custom title bar drawn by the renderer (brand + window controls); no
    // native menu bar. thickFrame keeps the Windows resize border and shadow.
    frame: false,
    thickFrame: true,
    backgroundColor: '#F5F7FA',
    icon: windowIcon(),
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webviewTag: false,
      spellcheck: false,
      enableWebSQL: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      navigateOnDragDrop: false,
      backgroundThrottling: false,
      // Offscreen mode is only used by the automated screenshot test: it keeps
      // painting even when the window is occluded, so captures are deterministic.
      offscreen: process.env.SEAFARER_QA_OFFSCREEN === '1',
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (saved?.maximized) mainWindow.maximize();
    mainWindow.show();
    if (IS_DEV) mainWindow.webContents.openDevTools({ mode: 'detach' });
  });

  mainWindow.setMenu(null);
  installKeyboardShortcuts(mainWindow);

  mainWindow.on('close', () => {
    const isMaximized = mainWindow.isMaximized();
    const normal = mainWindow.getNormalBounds();
    writeWindowState({ ...normal, maximized: isMaximized });
  });

  // Keep the renderer's custom title bar in sync with the real window state.
  const sendWindowState = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      mainWindow.webContents.send('window:state', {
        maximized: mainWindow.isMaximized(),
        fullScreen: mainWindow.isFullScreen(),
        focused: mainWindow.isFocused(),
      });
    } catch {
      /* window closing */
    }
  };
  for (const event of ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'focus', 'blur']) {
    mainWindow.on(event, sendWindowState);
  }
  mainWindow.webContents.once('did-finish-load', sendWindowState);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[renderer] gone', details);
    if (quitting) return;
    // Recover instead of leaving the user with a blank shell.
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.reload();
    }, 800);
  });

  mainWindow.webContents.on('unresponsive', () => console.error('[renderer] unresponsive'));
  mainWindow.webContents.on('console-message', (...args) => {
    // Electron changed this event's signature across majors; accept both shapes.
    const details =
      args[1] && typeof args[1] === 'object' ? args[1] : { level: args[1], message: args[2] };
    const level = details.level;
    const message = details.message;
    const severe = level === 'error' || level === 'warning' || level >= 2;
    if (IS_DEV || process.env.SEAFARER_QA || severe) console.log(`[ui:${level}] ${message}`);
  });

  if (process.env.SEAFARER_SCREENSHOT || process.env.SEAFARER_QA_ROUTES) {
    mainWindow.webContents.once('did-finish-load', () => {
      const delay = Number(process.env.SEAFARER_SCREENSHOT_DELAY || 6000);
      setTimeout(() => runQa(), delay);
    });
  }

  async function forcePaint() {
    try {
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.invalidate();
    } catch {
      /* best effort */
    }
    await new Promise((resolve) => setTimeout(resolve, 700));
  }

  async function runQa() {
    const shotDir = process.env.SEAFARER_QA_DIR || path.join(__dirname, '..', '..', 'qa');
    try {
      fs.mkdirSync(shotDir, { recursive: true });
      if (process.env.SEAFARER_QA_WINDOW) {
        const [w, h] = process.env.SEAFARER_QA_WINDOW.split('x').map(Number);
        if (w > 200 && h > 200) {
          mainWindow.setContentSize(w, h);
          await new Promise((resolve) => setTimeout(resolve, 1200));
        }
      }
      if (process.env.SEAFARER_QA_EVAL) {
        try {
          const value = await mainWindow.webContents.executeJavaScript(process.env.SEAFARER_QA_EVAL, true);
          console.log('[qa:eval]', JSON.stringify(value));
        } catch (error) {
          console.error('[qa:eval] failed', error);
        }
      }
      if (process.env.SEAFARER_QA_CDP) {
        try {
          mainWindow.webContents.debugger.attach('1.3');
          const shot = await mainWindow.webContents.debugger.sendCommand('Page.captureScreenshot', {
            format: 'png',
          });
          fs.mkdirSync(path.dirname(process.env.SEAFARER_QA_CDP), { recursive: true });
          fs.writeFileSync(process.env.SEAFARER_QA_CDP, Buffer.from(shot.data, 'base64'));
          console.log(`[qa] cdp screenshot -> ${process.env.SEAFARER_QA_CDP}`);
        } catch (error) {
          console.error('[qa] cdp screenshot failed', error);
        }
      }
      if (process.env.SEAFARER_QA_REPAINT) {
        const [w, h] = mainWindow.getSize();
        mainWindow.setSize(w + 1, h);
        await new Promise((resolve) => setTimeout(resolve, 400));
        mainWindow.setSize(w, h);
        await new Promise((resolve) => setTimeout(resolve, 600));
        console.log('[qa] repaint forced');
      }
      const routes = (process.env.SEAFARER_QA_ROUTES || '').split(',').map((r) => r.trim()).filter(Boolean);
      if (routes.length === 0 && process.env.SEAFARER_SCREENSHOT) {
        await forcePaint();
        const image = await mainWindow.webContents.capturePage();
        fs.writeFileSync(process.env.SEAFARER_SCREENSHOT, image.toPNG());
        console.log(`[qa] screenshot -> ${process.env.SEAFARER_SCREENSHOT}`);
      }
      for (const route of routes) {
        const name = route === '/' ? 'home' : route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
        await mainWindow.webContents.executeJavaScript(
          `window.__desktopQA ? window.__desktopQA.navigate(${JSON.stringify(route)}) : null`,
        );
        await new Promise((resolve) => setTimeout(resolve, 2200));
        await forcePaint();
        const image = await mainWindow.webContents.capturePage();
        const file = path.join(shotDir, `route-${name}.png`);
        fs.writeFileSync(file, image.toPNG());
        console.log(`[qa] ${route} -> ${file}`);
      }
      if (process.env.SEAFARER_QA_CROP) {
        // Opens the real crop window on a sample image, captures it, and closes it.
        const media = require('./media');
        const openPromise = media.crop(mainWindow, { uri: process.env.SEAFARER_QA_CROP, aspect: null });
        await new Promise((resolve) => setTimeout(resolve, 2500));
        const modal = BrowserWindow.getAllWindows().find((w) => w !== mainWindow && !w.isDestroyed());
        if (modal) {
          const image = await modal.webContents.capturePage();
          fs.writeFileSync(path.join(shotDir, 'crop-window.png'), image.toPNG());
          console.log('[qa] crop window captured');
          modal.close();
        }
        await openPromise;
        console.log('[qa] crop closed');
      }
      if (process.env.SEAFARER_QA_CAMERA) {
        const media = require('./media');
        const openPromise = media.camera(mainWindow);
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const modal = BrowserWindow.getAllWindows().find((w) => w !== mainWindow && !w.isDestroyed());
        if (modal) {
          const image = await modal.webContents.capturePage();
          fs.writeFileSync(path.join(shotDir, 'camera-window.png'), image.toPNG());
          console.log('[qa] camera window captured');
          modal.close();
        }
        await openPromise;
        console.log('[qa] camera closed');
      }
      if (process.env.SEAFARER_QA_MOUSE) {
        // QA-only: a real OS-level click at content coordinates, to verify that
        // inputs/buttons actually react to the mouse (not just programmatic focus).
        const [mx, my] = String(process.env.SEAFARER_QA_MOUSE).split(',').map(Number);
        for (const type of ['mouseDown', 'mouseUp']) {
          mainWindow.webContents.sendInputEvent({ type, x: mx, y: my, button: 'left', clickCount: 1 });
        }
        await new Promise((resolve) => setTimeout(resolve, 400));
        const active = await mainWindow.webContents.executeJavaScript(
          "document.activeElement?.tagName ?? 'none'",
        );
        console.log(`[qa] mouse ${mx},${my} -> active=${active}`);
      }
      if (process.env.SEAFARER_QA_FILL) {
        const fills = JSON.parse(process.env.SEAFARER_QA_FILL);
        for (const fill of fills) {
          const focused = await mainWindow.webContents.executeJavaScript(
            `(() => { const el = document.querySelectorAll('input,textarea')[${Number(fill.index)}]; if (!el) return false; el.focus(); return true; })()`,
          );
          if (focused) {
            mainWindow.webContents.insertText(String(fill.text ?? ''));
            await new Promise((resolve) => setTimeout(resolve, 120));
          }
        }
        console.log('[qa] filled inputs');
      }
      if (process.env.SEAFARER_QA_CLICK) {
        const clicked = await mainWindow.webContents.executeJavaScript(
          `(() => { const el = document.querySelector(${JSON.stringify(process.env.SEAFARER_QA_CLICK)}); if (!el) return false; el.click(); return true; })()`,
        );
        console.log(`[qa] click ${process.env.SEAFARER_QA_CLICK} -> ${clicked}`);
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      if (process.env.SEAFARER_QA_EVAL_LATE) {
        try {
          const value = await mainWindow.webContents.executeJavaScript(process.env.SEAFARER_QA_EVAL_LATE, true);
          console.log('[qa:eval-late]', JSON.stringify(value));
        } catch (error) {
          console.error('[qa:eval-late] failed', error);
        }
      }
      if (process.env.SEAFARER_QA_WAIT_AFTER_EVAL) {
        await new Promise((resolve) => setTimeout(resolve, Number(process.env.SEAFARER_QA_WAIT_AFTER_EVAL)));
      }
      if (process.env.SEAFARER_QA_FINAL_EVAL) {
        try {
          const value = await mainWindow.webContents.executeJavaScript(process.env.SEAFARER_QA_FINAL_EVAL, true);
          console.log('[qa:final-eval]', JSON.stringify(value));
        } catch (error) {
          console.error('[qa:final-eval] failed', error);
        }
      }
      if (process.env.SEAFARER_QA_FINAL_SCREENSHOT) {
        await forcePaint();
        const image = await mainWindow.webContents.capturePage();
        fs.writeFileSync(process.env.SEAFARER_QA_FINAL_SCREENSHOT, image.toPNG());
        console.log(`[qa] final screenshot -> ${process.env.SEAFARER_QA_FINAL_SCREENSHOT}`);
      }
    } catch (error) {
      console.error('[qa] failed', error);
    }
    if (process.env.SEAFARER_QA_HOLD) {
      await new Promise((resolve) => setTimeout(resolve, Number(process.env.SEAFARER_QA_HOLD)));
    }
    app.quit();
  }

  // Links open in the real browser, never inside the app shell.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow.webContents.getURL();
    const allowed =
      (DEV_URL && url.startsWith(DEV_URL)) || url.startsWith('app://bundle') || url === current;
    if (!allowed) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  if (DEV_URL) {
    mainWindow.loadURL(DEV_URL);
  } else {
    // Load the origin root, not /index.html: expo-router treats the pathname as
    // the first route, and "/" is the app's home tab.
    mainWindow.loadURL('app://bundle/');
  }

  return mainWindow;
}

/**
 * No native menu bar: the window is a branded, frameless desktop shell. Standard
 * editing shortcuts still work inside text fields (Chromium handles them); the
 * keyboard shortcuts developers need are kept in development only.
 */
function installKeyboardShortcuts(win) {
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = (input.key || '').toLowerCase();
    const ctrl = input.control || input.meta;
    if (IS_DEV && (key === 'f12' || (ctrl && input.shift && key === 'i'))) {
      win.webContents.toggleDevTools();
      event.preventDefault();
      return;
    }
    if (IS_DEV && ctrl && key === 'r') {
      win.webContents.reload();
      event.preventDefault();
    }
  });
}

app.whenReady().then(() => {
  paths.ensureAppDirs();
  ensureStartMenuShortcut();
  notifications.init();
  protocolBridge.registerHandlers();
  ipc.register(() => mainWindow);
  // Remove the default application menu entirely (File / Edit / View / …).
  Menu.setApplicationMenu(null);

  // The camera preview is the only permission the app can legitimately ask for.
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const url = details?.requestingUrl ?? webContents.getURL();
    const local = url.startsWith('app://bundle') || (DEV_URL && url.startsWith(DEV_URL));
    callback(local && permission === 'media');
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission, requestingOrigin) => {
    const local = requestingOrigin.startsWith('app://bundle') || (DEV_URL && requestingOrigin.startsWith(DEV_URL));
    return local && permission === 'media';
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  quitting = true;
  db.flushOnQuit();
});

process.on('uncaughtException', (error) => {
  console.error('[main] uncaught exception', error);
});
process.on('unhandledRejection', (reason) => {
  console.error('[main] unhandled rejection', reason);
});
