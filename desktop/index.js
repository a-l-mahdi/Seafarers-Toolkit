/**
 * Desktop entry point.
 *
 * The application itself is the original React Native source compiled for web by
 * react-native-web. This file is the desktop shell around it:
 *
 *  1. react-native-web's I18nManager is a no-op stub; the app relies on it for
 *     the RTL layout of the Persian UI, so the same objects are patched and the
 *     direction is mirrored onto <html>.
 *  2. A landscape desktop frame: left navigation rail, full-width content area,
 *     responsive card grids for the list screens, Vazirmatn for Persian.
 *  3. Small Chromium/Windows fixes that cannot live in app code (font loading,
 *     reload behaviour, window metrics).
 *
 * No screen, style or business logic of the Android app is modified.
 */
const boot = (typeof window !== 'undefined' && window.__SEAFARER_BOOT__) || {
  rtl: true,
  locale: 'fa',
  version: '6.8.5',
  documentDirectory: 'sf-file:///C:/Users/Public/SeafarersToolkit/documents/',
  cacheDirectory: 'sf-file:///C:/Users/Public/SeafarersToolkit/cache/',
};

let rtl = !!boot.rtl;
let themePreference = boot.theme || 'system';

/** Width of the persistent navigation rail. */
const SIDEBAR_WIDTH = 252;
/** Height of the custom (frameless) window title bar. */
const TITLEBAR_HEIGHT = 46;
/** The content column never gets wider than this, no matter the monitor. */
const MAX_CONTENT = 1560;
/** Below this the app keeps at least a usable content width. */
const MIN_CONTENT = 560;
/** On smaller displays the rail collapses to icons to give the content room. */
const COMPACT_RAIL_BREAKPOINT = 1120;
const COMPACT_RAIL = 76;

const PALETTE = {
  light: {
    bg: '#F5F7FA',
    surface: '#FFFFFF',
    text: '#12212E',
    muted: '#5B6B7A',
    border: '#DDE5EC',
    primary: '#0E5AA7',
    primaryMuted: '#E3EEF9',
    hover: '#EEF3F8',
    rail: '#FFFFFF',
  },
  dark: {
    bg: '#0D141B',
    surface: '#16202B',
    text: '#E8EEF4',
    muted: '#93A5B5',
    border: '#253443',
    primary: '#5FA8E8',
    primaryMuted: '#1B3A57',
    hover: '#1E2B38',
    rail: '#101923',
  },
};

const NAV_ITEMS = [
  {
    path: '/',
    fa: 'خانه',
    en: 'Home',
    icon: 'M3.5 10.5 12 3l8.5 7.5M5.5 9.5V21h13V9.5M9.5 21v-6h5v6',
  },
  {
    path: '/documents',
    fa: 'مدارک',
    en: 'Documents',
    icon: 'M7 3h7l4 4v14H7zM14 3v4h4M9.5 12h7M9.5 16h7',
  },
  {
    path: '/contracts',
    fa: 'قراردادها',
    en: 'Contracts',
    icon: 'M4 17.5c2 1.7 4.2 2.5 8 2.5s6-.8 8-2.5M6 13.5 12 11l6 2.5M12 11V5m-3 0h6',
  },
  {
    path: '/career',
    fa: 'پروفایل',
    en: 'Profile',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 21a7.5 7.5 0 0 1 15 0',
  },
  {
    path: '/more',
    fa: 'بیشتر',
    en: 'More',
    icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  },
];

function iconSvg(path) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
}

function prefersDark() {
  try {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

function isDarkTheme() {
  return themePreference === 'dark' || (themePreference === 'system' && prefersDark());
}

function applyOuterTheme(preference) {
  if (typeof document === 'undefined') return;
  themePreference = preference === 'dark' || preference === 'light' ? preference : 'system';
  const dark = isDarkTheme();
  const palette = dark ? PALETTE.dark : PALETTE.light;
  const root = document.documentElement;
  const set = (name, value) => root.style.setProperty(name, value);
  set('--sf-bg', palette.bg);
  set('--sf-surface', palette.surface);
  set('--sf-text', palette.text);
  set('--sf-muted', palette.muted);
  set('--sf-border', palette.border);
  set('--sf-primary', palette.primary);
  set('--sf-primary-muted', palette.primaryMuted);
  set('--sf-hover', palette.hover);
  set('--sf-rail', palette.rail);
  set('--seafarer-desk-bg', palette.bg);
  root.style.colorScheme = dark ? 'dark' : 'light';
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
}

/* ------------------------------------------------------------------ chrome */

function injectDesktopStyles() {
  if (typeof document === 'undefined' || document.getElementById('seafarer-desktop-style')) return;
  const style = document.createElement('style');
  style.id = 'seafarer-desktop-style';
  style.textContent = `
    :root {
      --sf-bg: #f5f7fa; --sf-surface: #ffffff; --sf-text: #12212e; --sf-muted: #5b6b7a;
      --sf-border: #dde5ec; --sf-primary: #0e5aa7; --sf-primary-muted: #e3eef9;
      --sf-hover: #eef3f8; --sf-rail: #ffffff;
      --sf-rail-width: ${SIDEBAR_WIDTH}px;
    }

    html, body { height: 100%; overflow: hidden; }
    html { background: var(--sf-bg); }
    body, #root { background: transparent !important; }

    /* Content area: the window minus the title bar and the navigation rail. */
    #root {
      display: block !important;
      height: 100% !important;
      padding-top: ${TITLEBAR_HEIGHT}px;
      padding-inline-start: var(--sf-rail-width);
      box-sizing: border-box;
      background: var(--sf-bg) !important;
    }
    #root > div {
      width: 100% !important;
      max-width: ${MAX_CONTENT}px !important;
      height: 100% !important;
      margin-inline: auto !important;
      box-shadow: none !important;
      overflow: hidden;
    }

    /* The phone bottom bar is replaced by the rail. */
    div:has(> [role="tab"]) { display: none !important; }

    /* ---- custom title bar (the window is frameless) ---- */
    #sf-titlebar {
      position: fixed;
      top: 0;
      inset-inline: 0;
      height: ${TITLEBAR_HEIGHT}px;
      display: flex;
      align-items: center;
      gap: 10px;
      padding-inline: 10px 0;
      background: var(--sf-rail);
      border-bottom: 1px solid var(--sf-border);
      z-index: 120;
      -webkit-app-region: drag;
      user-select: none;
      font-family: "Vazirmatn", "Segoe UI", Tahoma, sans-serif;
      color: var(--sf-text);
    }
    #sf-titlebar .sf-tb-brand {
      display: flex;
      align-items: center;
      gap: 9px;
      padding-inline: 6px;
      -webkit-app-region: no-drag;
      cursor: default;
    }
    #sf-titlebar .sf-tb-brand img {
      width: 22px;
      height: 22px;
      border-radius: 6px;
      display: block;
    }
    #sf-titlebar .sf-tb-brand strong {
      font-size: 12.5px;
      font-weight: 800;
      letter-spacing: 0.1px;
      white-space: nowrap;
    }
    #sf-titlebar .sf-tb-sep {
      width: 1px;
      height: 18px;
      background: var(--sf-border);
      flex: 0 0 auto;
    }
    #sf-titlebar .sf-tb-section {
      font-size: 12px;
      font-weight: 600;
      color: var(--sf-muted);
      -webkit-app-region: drag;
      white-space: nowrap;
    }
    #sf-titlebar .sf-tb-spacer { flex: 1; -webkit-app-region: drag; }
    #sf-titlebar .sf-tb-controls {
      display: flex;
      align-items: stretch;
      height: 100%;
      -webkit-app-region: no-drag;
    }
    #sf-titlebar .sf-tb-btn {
      width: 45px;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 0;
      background: transparent;
      color: var(--sf-text);
      cursor: default;
      opacity: 0.82;
    }
    #sf-titlebar .sf-tb-btn:hover { background: var(--sf-hover); opacity: 1; }
    #sf-titlebar .sf-tb-btn.close:hover { background: #e81123; color: #ffffff; opacity: 1; }
    #sf-titlebar .sf-tb-btn svg {
      width: 11px;
      height: 11px;
      stroke: currentColor;
      stroke-width: 1.15;
      fill: none;
    }

    /* ---- navigation rail ---- */
    #sf-sidebar {
      position: fixed;
      top: ${TITLEBAR_HEIGHT}px;
      bottom: 0;
      inset-inline-start: 0;
      width: var(--sf-rail-width);
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      padding: 18px 14px 14px;
      background: var(--sf-rail);
      border-inline-end: 1px solid var(--sf-border);
      z-index: 100;
      font-family: "Vazirmatn", "Segoe UI", Tahoma, sans-serif;
      color: var(--sf-text);
      user-select: none;
    }
    #sf-sidebar .sf-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 6px 6px 16px;
    }
    #sf-sidebar .sf-brand img {
      width: 40px;
      height: 40px;
      border-radius: 11px;
      display: block;
      box-shadow: 0 4px 14px rgba(14, 90, 167, 0.22);
    }
    #sf-sidebar .sf-brand strong {
      display: block;
      font-size: 14.5px;
      font-weight: 800;
      letter-spacing: 0.1px;
      line-height: 1.25;
    }
    #sf-sidebar .sf-brand span {
      display: block;
      font-size: 11px;
      color: var(--sf-muted);
      margin-top: 2px;
    }
    #sf-sidebar nav {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-top: 4px;
    }
    #sf-sidebar .sf-item {
      position: relative;
      display: flex;
      align-items: center;
      gap: 11px;
      width: 100%;
      box-sizing: border-box;
      padding: 10px 12px;
      border: 0;
      border-radius: 11px;
      background: transparent;
      color: var(--sf-text);
      font: inherit;
      font-size: 13.5px;
      font-weight: 600;
      text-align: start;
      cursor: pointer;
    }
    #sf-sidebar .sf-item svg {
      width: 19px;
      height: 19px;
      flex: 0 0 auto;
      opacity: 0.85;
    }
    #sf-sidebar .sf-item:hover { background: var(--sf-hover); }
    #sf-sidebar .sf-item.active {
      background: var(--sf-primary-muted);
      color: var(--sf-primary);
    }
    #sf-sidebar .sf-item.active::before {
      content: "";
      position: absolute;
      inset-inline-start: 0;
      top: 9px;
      bottom: 9px;
      width: 3px;
      border-radius: 3px;
      background: var(--sf-primary);
    }
    #sf-sidebar .sf-item.active svg { opacity: 1; }

    #sf-sidebar .sf-foot {
      margin-top: auto;
      padding: 12px 8px 0;
      border-top: 1px solid var(--sf-border);
      color: var(--sf-muted);
      font-size: 11px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    #sf-sidebar .sf-foot b { font-weight: 700; color: var(--sf-text); }

    /* ---- desktop list grids ---- */
    div:has(> div > a[href^="/document-detail"]),
    div:has(> div > a[href^="/contract-detail"]),
    div:has(> div > a[href^="/vessel-detail"]) {
      display: grid !important;
      grid-template-columns: repeat(auto-fill, minmax(min(318px, 100%), 1fr));
      align-items: stretch;
      align-content: start;
      column-gap: 12px;
      row-gap: 12px;
    }
    /* Contract cards carry more data (dates, rank, progress, action); give them
       a wider minimum so text never crowds the card border. They keep their own
       height instead of stretching to the tallest card in the row (an active
       card with its progress/action row would otherwise leave a hollow gap in
       completed cards). */
    div:has(> div > a[href^="/contract-detail"]) {
      grid-template-columns: repeat(auto-fill, minmax(min(400px, 100%), 1fr));
      align-items: start;
    }
    div:has(> div > a[href^="/document-detail"]) > div,
    div:has(> div > a[href^="/contract-detail"]) > div,
    div:has(> div > a[href^="/vessel-detail"]) > div {
      min-width: 0;
      height: 100%;
    }
    div:has(> div > a[href^="/document-detail"]) a,
    div:has(> div > a[href^="/contract-detail"]) a,
    div:has(> div > a[href^="/vessel-detail"]) a {
      height: 100%;
      box-sizing: border-box;
    }
    /* Contract cards keep their natural height (an active card is taller than
       a completed one); the grid must not stretch the shorter ones. */
    div:has(> div > a[href^="/contract-detail"]) > div,
    div:has(> div > a[href^="/contract-detail"]) a {
      height: auto;
    }
    /* The filter chips / section headers stay a full-width row above the grid. */
    div:has(> div > a[href^="/document-detail"]) > *:not(:has(a)),
    div:has(> div > a[href^="/contract-detail"]) > *:not(:has(a)),
    div:has(> div > a[href^="/vessel-detail"]) > *:not(:has(a)) {
      grid-column: 1 / -1;
    }

    /* ---- responsive: compact rail and stacked cards on smaller displays ---- */
    @media (max-width: 1120px) {
      :root { --sf-rail-width: 76px; }
      #sf-sidebar { padding: 14px 8px; }
      #sf-sidebar .sf-item { justify-content: center; padding: 12px 0; }
      #sf-sidebar .sf-item span { display: none; }
      #sf-sidebar .sf-foot { display: none; }
      #sf-titlebar .sf-tb-section,
      #sf-titlebar .sf-tb-sep { display: none; }
      [data-sf-layout="home"] { grid-template-columns: 1fr !important; }
      [data-sf-layout="home"] > * { grid-column: 1 / -1 !important; grid-row: auto !important; }
      [data-sf-layout="settings"] { grid-template-columns: 1fr !important; }
      [data-sf-layout="more"] { columns: 1; }
    }
    @media (max-width: 900px) {
      #sf-titlebar .sf-tb-brand strong { display: none; }
      #sf-titlebar .sf-tb-btn { width: 40px; }
    }
    @media (max-height: 700px) {
      #sf-sidebar { padding-top: 10px; }
      #sf-sidebar .sf-item { padding-block: 8px; }
    }

    /* ---- typography ---- */
    @font-face {
      font-family: "Vazirmatn";
      src: url("/fonts/Vazirmatn-Variable.woff2") format("woff2-variations"),
           url("/fonts/Vazirmatn-Variable.woff2") format("woff2");
      font-weight: 100 900;
      font-style: normal;
      font-display: swap;
    }
    html[lang="fa"] body,
    html[lang="fa"] body * {
      font-family: "Vazirmatn", "Segoe UI", Tahoma, sans-serif;
    }
    html[lang="fa"] svg,
    html[lang="fa"] svg text,
    html[lang="fa"] svg tspan {
      font-family: "Vazirmatn", "Segoe UI", Tahoma, sans-serif;
    }

    /* ---- screen layouts: two-column dashboard and card grids ---- */
    [data-sf-layout="settings"] {
      display: grid !important;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }
    /* The "More" menu reads better as two balanced magazine columns. */
    [data-sf-layout="more"] {
      display: block !important;
      columns: 2;
      column-gap: 16px;
    }
    [data-sf-layout="more"] > * {
      break-inside: avoid;
      margin-bottom: 16px;
    }
    [data-sf-layout="home"] {
      display: grid !important;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: start;
    }
    [data-sf-layout="home"] > :nth-child(1) { grid-column: 1 / -1; }
    [data-sf-layout="home"] > :nth-child(2) { grid-column: 1 / -1; }
    [data-sf-layout="home"] > :nth-child(3) { grid-column: 8 / 13; grid-row: 3; }
    [data-sf-layout="home"] > :nth-child(4) { grid-column: 1 / 8; grid-row: 3; }
    [data-sf-layout="home"] > :nth-child(5) { grid-column: 1 / 7; grid-row: 4; }
    [data-sf-layout="home"] > :nth-child(6) { grid-column: 7 / 13; grid-row: 4; }

    /* Forms and detail pages keep a readable measure instead of stretching. */
    [data-sf-narrow] {
      width: 100% !important;
      max-width: 1080px;
      margin-inline: auto;
    }

    /* ---- in-app dialogs (RN Web's Alert is a no-op) ---- */
    #sf-alert-overlay {
      position: fixed;
      inset: 0;
      z-index: 400;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(6, 12, 20, 0.42);
      font-family: "Vazirmatn", "Segoe UI", Tahoma, sans-serif;
      padding: 24px;
      box-sizing: border-box;
    }
    .sf-alert {
      width: min(430px, calc(100vw - 48px));
      box-sizing: border-box;
      background: var(--sf-surface);
      color: var(--sf-text);
      border: 1px solid var(--sf-border);
      border-radius: 16px;
      padding: 20px 20px 16px;
      box-shadow: 0 30px 80px rgba(4, 12, 22, 0.4);
    }
    .sf-alert h3 {
      margin: 0;
      font-size: 16px;
      font-weight: 800;
    }
    .sf-alert p {
      margin: 10px 0 0;
      color: var(--sf-muted);
      font-size: 13.5px;
      line-height: 1.8;
      white-space: pre-line;
    }
    .sf-alert-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 20px;
    }
    .sf-alert-btn {
      border: 0;
      border-radius: 10px;
      padding: 9px 15px;
      font: inherit;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      background: var(--sf-hover);
      color: var(--sf-text);
    }
    .sf-alert-btn:hover { filter: brightness(0.97); }
    .sf-alert-btn.primary { background: var(--sf-primary); color: #ffffff; }
    .sf-alert-btn.destructive { background: #c0392b; color: #ffffff; }

    /* Desktop scrollbars. */
    ::-webkit-scrollbar { width: 10px; height: 10px; }
    ::-webkit-scrollbar-thumb {
      background: color-mix(in srgb, var(--sf-muted) 32%, transparent);
      border-radius: 999px;
      border: 3px solid transparent;
      background-clip: padding-box;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: color-mix(in srgb, var(--sf-muted) 55%, transparent);
      background-clip: padding-box;
      border: 3px solid transparent;
    }
    ::-webkit-scrollbar-track { background: transparent; }
  `;
  document.head.appendChild(style);

  // Preload the Persian face so the first paint is already correct.
  try {
    const preload = document.createElement('link');
    preload.rel = 'preload';
    preload.as = 'font';
    preload.type = 'font/woff2';
    preload.crossOrigin = 'anonymous';
    preload.href = '/fonts/Vazirmatn-Variable.woff2';
    document.head.appendChild(preload);
  } catch {
    /* best effort */
  }
}

function buildTitleBar() {
  if (typeof document === 'undefined' || document.getElementById('sf-titlebar')) return;
  const fa = boot.locale === 'fa' || (!boot.locale && rtl);
  const icons = {
    minimize: '<svg viewBox="0 0 12 12"><path d="M2 6h8"/></svg>',
    maximize: '<svg viewBox="0 0 12 12"><rect x="2.2" y="2.2" width="7.6" height="7.6" rx="0.6"/></svg>',
    restore:
      '<svg viewBox="0 0 12 12"><rect x="1.8" y="3.8" width="6.4" height="6.4" rx="0.6"/><path d="M3.9 3.8V2.4c0-.4.3-.7.7-.7h5c.4 0 .7.3.7.7v5c0 .4-.3.7-.7.7H8.2"/></svg>',
    close: '<svg viewBox="0 0 12 12"><path d="M2.4 2.4l7.2 7.2M9.6 2.4L2.4 9.6"/></svg>',
  };
  const bar = document.createElement('div');
  bar.id = 'sf-titlebar';
  bar.innerHTML = `
    <div class="sf-tb-brand">
      <img src="/app-icon.png" alt="" draggable="false" />
      <strong>Seafarers Toolkit</strong>
    </div>
    <span class="sf-tb-sep"></span>
    <span class="sf-tb-section" id="sf-tb-section"></span>
    <div class="sf-tb-spacer"></div>
    <div class="sf-tb-controls">
      <button type="button" class="sf-tb-btn" data-action="minimize" aria-label="${fa ? 'کوچک‌کردن' : 'Minimize'}" title="${fa ? 'کوچک‌کردن' : 'Minimize'}">${icons.minimize}</button>
      <button type="button" class="sf-tb-btn" data-action="maximize" aria-label="${fa ? 'بزرگ‌کردن' : 'Maximize'}" title="${fa ? 'بزرگ‌کردن' : 'Maximize'}">${icons.maximize}</button>
      <button type="button" class="sf-tb-btn close" data-action="close" aria-label="${fa ? 'بستن' : 'Close'}" title="${fa ? 'بستن' : 'Close'}">${icons.close}</button>
    </div>
  `;
  document.body.appendChild(bar);
  titleBarElement = bar;
  titleBarIcons = icons;

  const controls = window.seafarer?.windowControls;
  const maximizeButton = bar.querySelector('[data-action="maximize"]');
  const setMaximized = (maximized) => {
    if (!maximizeButton) return;
    maximizeButton.innerHTML = maximized ? icons.restore : icons.maximize;
  };

  bar.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('.sf-tb-btn') : null;
    if (!button || !controls) return;
    const action = button.getAttribute('data-action');
    if (action === 'minimize') void controls.minimize();
    else if (action === 'maximize') void controls.toggleMaximize();
    else if (action === 'close') void controls.close();
  });
  bar.addEventListener('dblclick', (event) => {
    if (!(event.target instanceof Element) || event.target.closest('.sf-tb-btn')) return;
    if (controls) void controls.toggleMaximize();
  });

  if (controls) {
    controls.getState().then((state) => setMaximized(Boolean(state?.maximized))).catch(() => undefined);
    controls.onState((state) => setMaximized(Boolean(state?.maximized)));
  }
}

let titleBarElement = null;
let titleBarIcons = null;

function buildSidebar() {
  if (typeof document === 'undefined' || document.getElementById('sf-sidebar')) return;
  const fa = boot.locale === 'fa' || (!boot.locale && rtl);
  const aside = document.createElement('aside');
  aside.id = 'sf-sidebar';
  aside.setAttribute('aria-label', fa ? 'ناوبری اصلی' : 'Main navigation');
  aside.innerHTML = `
    <nav>
      ${NAV_ITEMS.map(
        (item) => `
        <button type="button" class="sf-item" data-path="${item.path}" title="${fa ? item.fa : item.en}">
          ${iconSvg(item.icon)}
          <span>${fa ? item.fa : item.en}</span>
        </button>`,
      ).join('')}
    </nav>
    <div class="sf-foot">
      <span>${fa ? 'نسخه' : 'Version'} <b>${boot.version || ''}</b></span>
      <span>${fa ? 'ویندوز' : 'Windows'}</span>
    </div>
  `;
  aside.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('.sf-item') : null;
    if (!button) return;
    const path = button.getAttribute('data-path');
    if (!path) return;
    if (typeof window.__sfNavigate === 'function') window.__sfNavigate(path);
  });
  document.body.appendChild(aside);
  sidebarElement = aside;
  syncSidebar();
}

let sidebarElement = null;

/** Which rail entry owns the current route (detail screens keep their section). */
function railPathFor(pathname) {
  const path = pathname || '/';
  if (path === '/' || path === '/index') return '/';
  if (path.startsWith('/document')) return '/documents';
  if (path.startsWith('/contract') || path.startsWith('/vessel') || path.startsWith('/trip')) return '/contracts';
  if (
    path.startsWith('/career') ||
    path.startsWith('/profile') ||
    path.startsWith('/ranks') ||
    path.startsWith('/cv') ||
    path.startsWith('/sea-time')
  ) {
    return '/career';
  }
  if (
    path.startsWith('/more') ||
    path.startsWith('/settings') ||
    path.startsWith('/calendar') ||
    path.startsWith('/reports') ||
    path.startsWith('/notifications')
  ) {
    return '/more';
  }
  return '/';
}

function syncSidebar() {
  if (!sidebarElement || typeof window === 'undefined') return;
  const active = railPathFor(window.location.pathname);
  sidebarElement.querySelectorAll('.sf-item').forEach((item) => {
    item.classList.toggle('active', item.getAttribute('data-path') === active);
  });
  const fa = boot.locale === 'fa' || (!boot.locale && rtl);
  const entry = NAV_ITEMS.find((item) => item.path === active);
  const section = document.getElementById('sf-tb-section');
  if (section) section.textContent = entry ? (fa ? entry.fa : entry.en) : '';
  enhanceLayout();
}

/** Routes whose content should keep a readable measure on a wide screen. */
const NARROW_ROUTE_RE =
  /^\/(?:document-form|document-detail|document-archive|document-alert|document-types|contract-form|contract-detail|vessel-form|vessel-detail|profile-form|ranks|sea-time|trip-checklist|trip-files|calendar|reports|notifications|vessels|cv)(?:\/|$)/;

/** The tallest vertical scroll content on screen (ignores horizontal chip rows). */
function mainScrollContent() {
  if (typeof document === 'undefined') return null;
  const root = document.getElementById('root');
  if (!root) return null;
  const viewport = document.documentElement.clientWidth;
  const candidates = [];
  // Detected structurally (computed overflow + real scroll range) rather than by
  // class name: production minification renames react-native-web's atomic classes.
  for (const scroller of root.querySelectorAll('div')) {
    if (scroller.clientHeight < 240) continue;
    if (scroller.scrollHeight <= scroller.clientHeight + 20) continue;
    let style;
    try {
      style = getComputedStyle(scroller);
    } catch {
      continue;
    }
    if (!/(auto|scroll)/.test(style.overflowY)) continue;
    const content = scroller.firstElementChild;
    if (!content) continue;
    const rect = content.getBoundingClientRect();
    // Only the tab scene on screen may be tagged; the others sit a page away.
    if (rect.width < 640 || rect.height < 240) continue;
    if (rect.right < 20 || rect.left > viewport - 20) continue;
    candidates.push({ content, height: content.scrollHeight || rect.height });
  }
  candidates.sort((a, b) => b.height - a.height);
  return candidates.length > 0 ? candidates[0].content : null;
}

/**
 * Applies the desktop grid for the current screen. Kept outside the app source:
 * it only tags the existing scroll container, the CSS above does the layout.
 */
function enhanceLayout() {
  if (typeof document === 'undefined' || !document.body) return;
  document.querySelectorAll('[data-sf-layout]').forEach((el) => el.removeAttribute('data-sf-layout'));
  document.querySelectorAll('[data-sf-narrow]').forEach((el) => el.removeAttribute('data-sf-narrow'));
  const path = window.location.pathname || '/';
  const layout = path === '/' ? 'home' : path === '/more' ? 'more' : path === '/settings' ? 'settings' : null;
  const content = mainScrollContent();
  if (!content) return;
  if (layout) {
    content.setAttribute('data-sf-layout', layout);
  } else if (NARROW_ROUTE_RE.test(path)) {
    content.setAttribute('data-sf-narrow', '');
  }
}

let layoutObserver = null;
function watchLayoutChanges() {
  if (typeof document === 'undefined' || layoutObserver) return;
  const root = document.getElementById('root');
  if (!root || typeof MutationObserver === 'undefined') return;
  let timer = null;
  layoutObserver = new MutationObserver(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      enhanceLayout();
    }, 180);
  });
  layoutObserver.observe(root, { childList: true, subtree: true });
}

function installLocationWatcher() {
  if (typeof window === 'undefined' || window.__sfLocationWatcher) return;
  window.__sfLocationWatcher = true;
  const notify = () => {
    // The pager animates the new page into place; re-tag after it settles.
    for (const delay of [0, 280, 700]) setTimeout(syncSidebar, delay);
  };
  for (const method of ['pushState', 'replaceState']) {
    const original = window.history[method];
    if (typeof original !== 'function') continue;
    window.history[method] = function patchedHistory(...args) {
      const result = original.apply(this, args);
      notify();
      return result;
    };
  }
  window.addEventListener('popstate', notify);
}

/** The renderer must lay out at exactly the width the content area has. */
function railWidth() {
  const viewport = typeof document === 'undefined' ? 0 : document.documentElement.clientWidth || 0;
  return viewport > 0 && viewport <= COMPACT_RAIL_BREAKPOINT ? COMPACT_RAIL : SIDEBAR_WIDTH;
}

function contentWidth() {
  if (typeof document === 'undefined') return MAX_CONTENT;
  const available = (document.documentElement.clientWidth || 0) - railWidth();
  return Math.max(MIN_CONTENT, Math.min(available, MAX_CONTENT));
}

function contentHeight() {
  if (typeof document === 'undefined') return 800;
  return Math.max(360, (document.documentElement.clientHeight || 0) - TITLEBAR_HEIGHT);
}

function capWindowWidth() {
  try {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      get: () => contentWidth(),
    });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      get: () => contentHeight(),
    });
  } catch {
    /* older engines: the CSS width still constrains the visible column */
  }
}

function notifyDimensions() {
  try {
    window.dispatchEvent(new Event('resize'));
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ patches */

function applyDirection() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('dir', rtl ? 'rtl' : 'ltr');
  root.setAttribute('lang', boot.locale || (rtl ? 'fa' : 'en'));
  if (document.body) document.body.style.direction = rtl ? 'rtl' : 'ltr';
}

function modulesToPatch() {
  const list = [];
  try {
    list.push(require('react-native-web'));
  } catch {
    /* native build, not a web bundle */
  }
  try {
    list.push(require('react-native'));
  } catch {
    /* ignore */
  }
  return list;
}

function patchI18nManager(manager) {
  if (!manager) return;
  try {
    Object.defineProperty(manager, 'isRTL', {
      configurable: true,
      enumerable: true,
      get: () => rtl,
    });
    manager.allowRTL = () => {};
    manager.forceRTL = (value) => {
      rtl = !!value;
      applyDirection();
    };
    manager.getConstants = () => ({
      isRTL: rtl,
      doLeftAndRightSwapInRTL: true,
      localeIdentifier: boot.locale || 'fa',
    });
  } catch (error) {
    console.warn('[desktop] could not patch I18nManager', error);
  }
}

/* ------------------------------------------------------- in-app Alert.alert */

const alertQueue = [];
let alertOpen = false;

function nextAlert() {
  const options = alertQueue.shift();
  if (!options) {
    alertOpen = false;
    return;
  }
  alertOpen = true;
  const buttons =
    Array.isArray(options.buttons) && options.buttons.length > 0
      ? options.buttons
      : [{ text: 'OK' }];

  const overlay = document.createElement('div');
  overlay.id = 'sf-alert-overlay';

  const dialog = document.createElement('div');
  dialog.className = 'sf-alert';
  dialog.setAttribute('role', 'alertdialog');
  dialog.setAttribute('aria-modal', 'true');

  if (options.title) {
    const title = document.createElement('h3');
    title.textContent = String(options.title);
    dialog.appendChild(title);
  }
  if (options.message) {
    const message = document.createElement('p');
    message.textContent = String(options.message);
    dialog.appendChild(message);
  }

  const actions = document.createElement('div');
  actions.className = 'sf-alert-actions';
  const close = (button) => {
    overlay.remove();
    document.removeEventListener('keydown', onKey, true);
    try {
      button?.onPress?.();
    } finally {
      nextAlert();
    }
  };
  const cancelButton =
    buttons.find((button) => button.style === 'cancel') ?? buttons[buttons.length - 1];

  buttons.forEach((button) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = `sf-alert-btn${
      button.style === 'destructive' ? ' destructive' : button.style === 'cancel' ? '' : ' primary'
    }`;
    element.textContent = String(button.text ?? 'OK');
    element.addEventListener('click', () => close(button));
    actions.appendChild(element);
  });
  dialog.appendChild(actions);
  overlay.appendChild(dialog);
  document.body.appendChild(overlay);

  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close(cancelButton);
    }
  };
  document.addEventListener('keydown', onKey, true);

  setTimeout(() => actions.querySelector('button')?.focus(), 30);
}

function showAlert(title, message, buttons) {
  alertQueue.push({ title, message, buttons });
  if (!alertOpen) nextAlert();
}

function patchAlert(Alert) {
  if (!Alert) return;
  try {
    Alert.alert = (title, message, buttons) => showAlert(title, message, buttons);
  } catch (error) {
    console.warn('[desktop] could not patch Alert', error);
  }
}

function patchAppearance(appearance) {
  if (!appearance) return;
  try {
    appearance.setColorScheme = (scheme) => {
      applyOuterTheme(scheme === 'dark' || scheme === 'light' ? scheme : 'system');
    };
  } catch {
    /* frozen in some RN-web versions */
  }
}

/* ------------------------------------------------------------------ boot */

let patched = 0;
for (const mod of modulesToPatch()) {
  if (mod.I18nManager) {
    patchI18nManager(mod.I18nManager);
    patched += 1;
  }
  if (mod.Appearance) patchAppearance(mod.Appearance);
  if (mod.Alert) patchAlert(mod.Alert);
}

applyDirection();
injectDesktopStyles();
applyOuterTheme(themePreference);
buildTitleBar();
buildSidebar();
installLocationWatcher();
capWindowWidth();
watchLayoutChanges();
setTimeout(enhanceLayout, 300);
setTimeout(enhanceLayout, 900);

// Follow the OS when the app's theme preference is "system".
try {
  const media = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  if (media && media.addEventListener) {
    media.addEventListener('change', () => {
      if (themePreference === 'system') applyOuterTheme('system');
    });
  }
} catch {
  /* ignore */
}

// Let the shims know where the app's files live before any service runs.
if (typeof window !== 'undefined') {
  window.__SEAFARER_PATHS__ = {
    documentDirectory: boot.documentDirectory,
    cacheDirectory: boot.cacheDirectory,
  };
  if (window.seafarer?.app?.log) {
    window.seafarer.app.log('log', [
      `[desktop] boot rtl=${rtl} locale=${boot.locale} patched=${patched} content=${contentWidth()}`,
    ]);
  }
}

// Surface renderer crashes with a stack in the terminal (no devtools needed).
if (typeof window !== 'undefined') {
  const report = (label, error) => {
    try {
      window.seafarer?.app?.log('error', [label, error?.stack || String(error)]);
    } catch {
      /* ignore */
    }
  };
  window.addEventListener('error', (event) => report('[desktop] window error', event.error ?? event.message));
  window.addEventListener('unhandledrejection', (event) => {
    const message = String(event.reason?.message ?? event.reason ?? '');
    // expo-font probes icon fonts with FontFaceObserver (12s timeout). On a busy
    // dev Metro server that probe can time out even though the font renders; it
    // must not cover the app with the development error overlay.
    if (/ms timeout exceeded/.test(message)) {
      event.preventDefault();
      return;
    }
    report('[desktop] unhandled rejection', event.reason);
  });
}

// Recompute the layout before the first mount and once the tree exists.
notifyDimensions();
setTimeout(notifyDimensions, 100);
setTimeout(notifyDimensions, 800);

// Boot the real app (expo-router registers the root component itself).
require('expo-router/entry');

// expo-font probes icon fonts with a 12s FontFaceObserver timeout. On a slow
// Metro dev server that probe can reject even though the glyphs render, and the
// development error overlay would then cover the app. Production loads fonts
// locally and never hits it; silence only this exact probe.
{
  const originalConsoleError = console.error.bind(console);
  console.error = (...args) => {
    const text = args
      .map((value) => (value && value.message ? value.message : String(value)))
      .join(' ');
    if (/ms timeout exceeded/.test(text)) return;
    originalConsoleError(...args);
  };
}

// Router is available once expo-router's entry has mounted.
setTimeout(() => {
  try {
    const router = require('expo-router').router;
    window.__sfNavigate = (path) => router.navigate(path);

    // QA hook: lets the automated smoke test visit every route in one run.
    window.__desktopQA = {
      navigate: (path) => router.push(path),
      replace: (path) => router.replace(path),
      back: () => router.back(),
    };

    // The language switch reloads the app at the root (fresh history). Restore
    // the screen the user was on, on top of home, so its back button still works.
    try {
      const target = window.sessionStorage.getItem('seafarer:reload-return');
      window.sessionStorage.removeItem('seafarer:reload-return');
      if (target && target !== '/' && target !== '/index') {
        setTimeout(() => {
          try {
            router.push(target);
          } catch {
            /* stay on home if the route no longer exists */
          }
        }, 250);
      }
    } catch {
      /* sessionStorage unavailable */
    }

    syncSidebar();
  } catch (error) {
    console.warn('[desktop] desktop shell unavailable', error);
  }
}, 0);
