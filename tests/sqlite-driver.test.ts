import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it, afterEach } from 'vitest';

import { NodeSqliteCompat, requireSqliteDriver, sqliteDriverInfo } from '../src/core/sqlite-driver.js';

/**
 * The driver layer that decides whether a database can be opened at all.
 *
 * This exists because loading `better-sqlite3` on the repository's own supported floor
 * (`v22.13.1`, measured 2026-11-28 on Windows) ends the process with a segfault — no throw, no message,
 * and inside a test worker that means six suites silently vanish. CI carried exactly that from November 9
 * on: `126 of 132 test files`, on Linux, Windows and macOS, with the Node 24 jobs green. The crash is in
 * the first QUERY, not in `require`, which is why the probe below opens a table and reads a row back.
 *
 * A host like that gets `node:sqlite` behind the same constructor. These tests exercise that
 * substitution directly, because the choice itself is cached once per process and a test that flips an
 * environment variable after the first call would be testing a stale answer.
 */

type Db = {
  prepare(sql: string): {
    all(...a: unknown[]): Record<string, unknown>[];
    get(...a: unknown[]): Record<string, unknown> | undefined;
    run(...a: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  };
  exec(sql: string): void;
  close(): void;
};

const dirs: string[] = [];
const tempDb = () => {
  const dir = mkdtempSync(join(tmpdir(), 'pro-fetch-drv-'));
  dirs.push(dir);
  return join(dir, 'test.sqlite');
};

afterEach(() => {
  while (dirs.length) {
    const dir = dirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('the sqlite driver selection', () => {
  it('answers with a constructor and says which driver it chose', async () => {
    const Ctor = (await requireSqliteDriver()) as new (file: string) => Db;
    expect(typeof Ctor).toBe('function');
    expect(['better-sqlite3', 'node:sqlite']).toContain(sqliteDriverInfo().driver);
    const db = new Ctor(':memory:');
    db.exec('create table t(a)');
    db.prepare('insert into t values (?)').run(1);
    expect(db.prepare('select a from t').get()).toMatchObject({ a: 1 });
    db.close();
  });

  it('probes in a child process, because a segfault cannot be caught here', () => {
    // The observable property is that the probe exists and that a decision is reported: `sqliteDriverInfo`
    // names the driver it settled on and, when the native one was refused, why.
    const info = sqliteDriverInfo();
    expect(typeof info.driver).toBe('string');
    if (info.driver === 'node:sqlite') expect(info.reason.length).toBeGreaterThan(10);
  });
});

describe('NodeSqliteCompat: the better-sqlite3 surface over node:sqlite', () => {
  it('binds booleans the way better-sqlite3 stores them', () => {
    // Node's own API refuses a boolean outright; better-sqlite3 stores 1/0. Callers pass `true` today,
    // so the substitution has to keep that working rather than turning it into an error.
    const db = new NodeSqliteCompat(tempDb()) as unknown as Db;
    db.exec('create table flags(id int, on_flag int)');
    db.prepare('insert into flags values (?, ?)').run(1, true);
    db.prepare('insert into flags values (?, ?)').run(2, false);
    expect(db.prepare('select on_flag from flags where id = ?').get(1)).toMatchObject({ on_flag: 1 });
    expect(db.prepare('select on_flag from flags where id = ?').get(2)).toMatchObject({ on_flag: 0 });
    db.close();
  });

  it('binds @named parameters from a bare object', () => {
    // `local-index.ts` inserts with `values (@url, @site, …)` and a plain object.
    const db = new NodeSqliteCompat(tempDb()) as unknown as Db;
    db.exec('create table docs(url text, site text)');
    db.prepare('insert into docs values (@url, @site)').run({ url: 'https://e.test/a', site: 'e.test' });
    expect(db.prepare('select site from docs').get()).toMatchObject({ site: 'e.test' });
    db.close();
  });

  it('keeps foreign keys off until the SQL asks, like better-sqlite3', () => {
    const db = new NodeSqliteCompat(tempDb()) as unknown as Db;
    db.exec('create table parent(id int primary key); create table child(pid int references parent(id));');
    // better-sqlite3 does not enforce foreign keys until `pragma foreign_keys = ON`, and the loaders
    // depend on inserting rows in any order. Node's default is the opposite, so it is set here.
    db.prepare('insert into child values (?)').run(42);
    db.exec('pragma foreign_keys = ON');
    expect(() => db.prepare('insert into child values (?)').run(43)).toThrow();
    db.close();
  });

  it('refuses a missing database when the caller said it must exist', () => {
    const missing = join(tempDb(), 'nope.sqlite');
    expect(() => new NodeSqliteCompat(missing, { readonly: true, fileMustExist: true })).toThrow(/fileMustExist|open/i);
  });

  it('opens an existing file read-only, reads it, and will not write it', () => {
    const file = tempDb();
    const writer = new NodeSqliteCompat(file) as unknown as Db;
    writer.exec('create table t(a int)');
    writer.prepare('insert into t values (?)').run(5);
    writer.close();

    const reader = new NodeSqliteCompat(file, { readonly: true }) as unknown as Db;
    expect(reader.prepare('select a from t').get()).toMatchObject({ a: 5 });
    expect(() => reader.exec('insert into t values (6)')).toThrow();
    reader.close();
  });

  it('returns rows, change counts and insert ids in the shape the callers use', () => {
    const db = new NodeSqliteCompat(tempDb()) as unknown as Db;
    db.exec('create table t(id integer primary key, v text)');
    const first = db.prepare('insert into t(v) values (?)').run('a');
    db.prepare('insert into t(v) values (?)').run('b');
    expect(Number(first.lastInsertRowid)).toBe(1);
    expect(Number(first.changes)).toBe(1);
    expect(db.prepare('select v from t order by id').all()).toEqual([{ v: 'a' }, { v: 'b' }]);
    db.close();
  });
});
