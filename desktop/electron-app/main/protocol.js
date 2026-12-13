'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { protocol, net } = require('electron');
const { pathToFileURL } = require('node:url');
const { toFsPath, assertReadable } = require('./paths');
const { mimeFromName } = require('./fsbridge');

/**
 * Renderer transport.
 *
 *  app://bundle/...   the exported Expo web app (HTML/JS/CSS/fonts)
 *  sf-file:///C:/...  the user's own files, served read-only from this process
 *
 * Both schemes are registered as standard + secure so history.pushState (the
 * router), fetch and canvas all behave like an https page — without ever exposing
 * the file: scheme to the renderer.
 */
const APP_SCHEME = 'app';
const APP_HOST = 'bundle';
const FILE_SCHEME = 'sf-file';

const rendererRoot = path.join(__dirname, '..', 'renderer');
const assetsRoot = path.join(__dirname, '..', 'assets');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
};

function contentType(filePath) {
  return MIME[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
}

function registerSchemes() {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_SCHEME,
      privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
    },
    {
      scheme: FILE_SCHEME,
      privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
    },
  ]);
}

function inside(child, parent) {
  const c = path.resolve(child).toLowerCase();
  const p = path.resolve(parent).toLowerCase();
  return c === p || c.startsWith(`${p}${path.sep}`);
}

function serveFile(filePath, extraHeaders = {}) {
  try {
    const body = fs.readFileSync(filePath);
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': contentType(filePath),
        'Cache-Control': 'no-store',
        ...extraHeaders,
      },
    });
  } catch {
    return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
  }
}

function appHandler(request) {
  const url = new URL(request.url);
  let pathname = decodeURIComponent(url.pathname || '/');
  if (pathname === '/' || pathname === '') pathname = '/index.html';

  // Desktop-only helper pages (crop / camera) live outside the Expo bundle.
  if (pathname.startsWith('/__desktop/')) {
    const target = path.join(assetsRoot, pathname.slice('/__desktop/'.length));
    if (!inside(target, assetsRoot)) return new Response('Forbidden', { status: 403 });
    return serveFile(target);
  }

  const target = path.join(rendererRoot, pathname);
  if (!inside(target, rendererRoot)) return new Response('Forbidden', { status: 403 });

  if (fs.existsSync(target) && fs.statSync(target).isFile()) return serveFile(target);

  // Single-page export: any client route resolves to index.html.
  if (!path.extname(pathname)) {
    return serveFile(path.join(rendererRoot, 'index.html'));
  }
  return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
}

function fileHandler(request) {
  const filePath = toFsPath(request.url);
  try {
    assertReadable(filePath);
  } catch {
    return new Response('Forbidden', { status: 403 });
  }
  try {
    const body = fs.readFileSync(filePath);
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': mimeFromName(filePath),
        'Cache-Control': 'no-cache',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

function registerHandlers() {
  protocol.handle(APP_SCHEME, appHandler);
  protocol.handle(FILE_SCHEME, fileHandler);
}

module.exports = { registerSchemes, registerHandlers, APP_SCHEME, APP_HOST, FILE_SCHEME, rendererRoot };
