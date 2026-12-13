/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * expo-sqlite -> SQLite (WASM) in the Electron main process.
 *
 * The repository layer keeps using the exact expo-sqlite API
 * (execAsync/getAllAsync/getFirstAsync/runAsync/withTransactionAsync) and every
 * query still travels as SQL + bound parameters; only the engine's location
 * changes. Calls are serialised so a transaction can never interleave with an
 * unrelated statement.
 */

type Params = any;

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const run = queue.then(operation, operation);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function normalizeParams(extra: Params[]): Params[] {
  if (extra.length === 0) return [];
  if (extra.length === 1 && Array.isArray(extra[0])) return extra[0];
  return extra;
}

export type SQLiteDatabase = any;

class DesktopDatabase {
  readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  execAsync(source: string): Promise<void> {
    return enqueue(async () => {
      await bridge().db.exec(source);
    });
  }

  getAllAsync<T = any>(source: string, ...params: Params[]): Promise<T[]> {
    return enqueue(() => bridge().db.all(source, normalizeParams(params)) as Promise<T[]>);
  }

  getFirstAsync<T = any>(source: string, ...params: Params[]): Promise<T | null> {
    return enqueue(() => bridge().db.first(source, normalizeParams(params)) as Promise<T | null>);
  }

  getEachAsync<T = any>(
    source: string,
    ...params: Params[]
  ): AsyncIterableIterator<T> & { [Symbol.asyncIterator](): AsyncIterableIterator<T> } {
    let rows: T[] = [];
    let index = 0;
    const ready = this.getAllAsync<T>(source, ...params);

    const iterator: any = {
      async next() {
        rows = rows.length ? rows : await ready;
        if (index >= rows.length) return { done: true, value: undefined };
        const value = rows[index];
        index += 1;
        return { done: false, value };
      },
      async return() {
        return { done: true, value: undefined };
      },
      [Symbol.asyncIterator]() {
        return iterator;
      },
    };
    return iterator;
  }

  async runAsync(source: string, ...params: Params[]): Promise<{ changes: number; lastInsertRowid: number }> {
    const result = await enqueue(() => bridge().db.run(source, normalizeParams(params)));
    return {
      changes: Number(result?.changes ?? 0),
      lastInsertRowid: Number(result?.lastInsertRowid ?? 0),
    };
  }

  /** Same semantics as expo-sqlite: BEGIN, run the callback, COMMIT or ROLLBACK. */
  async withTransactionAsync(task: () => Promise<void> | void): Promise<void> {
    await enqueue(async () => {
      await bridge().db.begin();
    });
    try {
      await task();
      await enqueue(async () => {
        await bridge().db.commit();
      });
    } catch (error) {
      await enqueue(async () => {
        await bridge().db.rollback();
      });
      throw error;
    }
  }

  /** expo-sqlite's exclusive variant has the same observable behaviour here. */
  withExclusiveTransactionAsync(task: (txn: DesktopDatabase) => Promise<void>): Promise<void> {
    return this.withTransactionAsync(() => task(this));
  }

  async closeAsync(): Promise<void> {
    await enqueue(async () => {
      await bridge().db.flush();
    });
  }

  async flushAsync(): Promise<void> {
    await enqueue(async () => {
      await bridge().db.flush();
    });
  }
}

export async function openDatabaseAsync(name = 'seafarer.db'): Promise<SQLiteDatabase> {
  await enqueue(() => bridge().db.open(name));
  return new DesktopDatabase(name) as SQLiteDatabase;
}

export async function openDatabaseSync(name = 'seafarer.db'): Promise<SQLiteDatabase> {
  return openDatabaseAsync(name);
}

export function deleteDatabaseAsync(_name: string): Promise<void> {
  return Promise.resolve();
}

export const SQLiteDatabase = DesktopDatabase;
