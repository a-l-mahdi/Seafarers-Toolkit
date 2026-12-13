'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { roots, ensureDir } = require('./paths');

/**
 * expo-sqlite replacement.
 *
 * SQLite itself is the real thing — SQLite 3 compiled to WebAssembly (sql.js),
 * running inside the main process. Keeping it in main (instead of the renderer)
 * means the renderer never gets filesystem or Node access, and the database file
 * is written atomically by the trusted side.
 *
 * The renderer's repository layer is unchanged: it still calls
 * getAllAsync / getFirstAsync / runAsync / execAsync / withTransactionAsync on the
 * same SQL, and this adapter implements exactly that contract.
 */

let SQL = null;
let db = null;
let dbFile = null;
let dirty = false;
let saveTimer = null;
let transactionDepth = 0;
let closed = false;

const WRITE_RE = /^\s*(insert|update|delete|replace|create|drop|alter|vacuum|reindex|attach|detach)\b/i;

function statementWrites(sql) {
  if (!sql) return false;
  return String(sql)
    .split(';')
    .some((part) => WRITE_RE.test(part));
}

function markDirty() {
  dirty = true;
  if (saveTimer || transactionDepth > 0) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (!dirty || transactionDepth > 0) return;
    try {
      flush();
    } catch (error) {
      console.error('[db] save failed', error);
    }
  }, 150);
}

/** Writes the in-memory database to disk (tmp + rename, so a crash can't truncate it). */
function flush() {
  if (!db || !dbFile) return;
  const bytes = db.export();
  ensureDir(path.dirname(dbFile));
  const tmp = `${dbFile}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, Buffer.from(bytes));
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, dbFile);
  dirty = false;
}

function normalizeParams(params) {
  if (params == null) return [];
  const list = Array.isArray(params) ? params : [params];
  return list.map((value) => {
    if (value === undefined) return null;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (value instanceof Date) return value.toISOString();
    return value;
  });
}

async function open(name = 'seafarer.db') {
  if (db) return;
  const r = roots();
  ensureDir(r.data);
  dbFile = name && name !== 'seafarer.db' ? path.join(r.data, name) : r.dbFile;

  if (!SQL) {
    const initSqlJs = require('sql.js');
    const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
    SQL = await initSqlJs({ wasmBinary: fs.readFileSync(wasmPath) });
  }

  let bytes = null;
  if (fs.existsSync(dbFile)) {
    try {
      bytes = fs.readFileSync(dbFile);
      if (!bytes.length) bytes = null;
    } catch (error) {
      console.error('[db] unreadable database, starting empty', error);
    }
  }
  db = bytes ? new SQL.Database(new Uint8Array(bytes)) : new SQL.Database();
  closed = false;
  flush(); // materialise an empty file right away so first launch has one on disk
}

function requireDb() {
  if (!db) throw new Error('DB_NOT_OPEN');
  return db;
}

function exec(sql) {
  const database = requireDb();
  database.exec(String(sql));
  if (statementWrites(sql)) markDirty();
}

function all(sql, params) {
  const database = requireDb();
  const stmt = database.prepare(String(sql));
  try {
    stmt.bind(normalizeParams(params));
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    return rows;
  } finally {
    stmt.free();
  }
}

function first(sql, params) {
  const rows = all(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function run(sql, params) {
  const database = requireDb();
  const bind = normalizeParams(params);
  if (bind.length > 0) database.run(String(sql), bind);
  else database.run(String(sql));
  const changes = database.getRowsModified();
  let lastInsertRowid = 0;
  try {
    const res = database.exec('SELECT last_insert_rowid() AS id');
    lastInsertRowid = Number(res?.[0]?.values?.[0]?.[0] ?? 0);
  } catch {
    lastInsertRowid = 0;
  }
  if (statementWrites(sql)) markDirty();
  return { changes, lastInsertRowid };
}

function begin() {
  requireDb().run('BEGIN');
  transactionDepth += 1;
}

function commit() {
  if (transactionDepth === 0) return;
  transactionDepth -= 1;
  requireDb().run('COMMIT');
  markDirty();
}

function rollback() {
  if (transactionDepth === 0) return;
  transactionDepth = 0;
  try {
    requireDb().run('ROLLBACK');
  } catch {
    /* nothing to roll back */
  }
}

/** Called from the renderer's withTransactionAsync (same connection semantics as expo-sqlite). */
async function withTransaction(operation) {
  begin();
  try {
    await operation();
    commit();
  } catch (error) {
    rollback();
    throw error;
  }
}

function close() {
  if (!db) return;
  try {
    flush();
  } catch (error) {
    console.error('[db] final flush failed', error);
  }
  db.close();
  db = null;
  closed = true;
}

function flushOnQuit() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (db) {
    try {
      flush();
    } catch (error) {
      console.error('[db] quit flush failed', error);
    }
  }
}

module.exports = {
  open,
  exec,
  all,
  first,
  run,
  begin,
  commit,
  rollback,
  withTransaction,
  close,
  flush,
  flushOnQuit,
  isOpen: () => !!db,
  isClosed: () => closed,
};
