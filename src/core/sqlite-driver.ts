/**
 * Loading the optional `better-sqlite3` driver — one place, because four modules need it.
 *
 * ## Why two strategies are tried
 *
 * Because each one failed on a runner where the other worked, and both failures were measured rather than
 * argued about:
 *
 * - `await import(specifier)` with a variable, the form every call site used before this file existed,
 *   failed on the Linux and macOS runners of Actions run 44345633510: `Failed to load url better-sqlite3
 *   (resolved id: better-sqlite3). Does the file exist?` — a resolver error out of Vitest's Vite layer,
 *   raised before any SQLite code ran. Windows resolved it, which is why it never showed up locally. It
 *   began with the move from better-sqlite3 11 (which ships `main` only) to 13.2.0 (which ships an
 *   `exports` map and bundles all eight platform prebuilds).
 * - `createRequire`, Node's own CommonJS resolution, then failed on the Windows runner of run
 *   44774208976: `Cannot find module 'better-sqlite3', Require stack: …/src/core/sqlite-driver.ts`.
 *
 * So neither spelling is the portable one, and the loader tries both before reporting anything, keeping
 * each reason. Anyone tempted to "simplify" this back to a single strategy should read those two run ids
 * first.
 *
 * ## Why a load can be fatal, and what is done about it
 *
 * A `try/catch` cannot cover every way a native addon fails. Measured 2026-11-28 with the Node the
 * repository promises (`v22.13.1`, the CI matrix's lower bound) on this machine:
 *
 *     require('better-sqlite3') → Segmentation fault (exit 139, no output)
 *
 * while the same call under Node 24 loads fine. Inside a Vitest fork that is not an error the suite can
 * see — the worker dies and its file never reports. That is the whole of the CI failure this repository
 * has carried since November 9: on every run, on Linux, Windows and macOS, the Node 22.13 jobs lost
 * **exactly six test files** (`126 of 132`, `2003 of 2115`) — `gtfs`, `gtfs-stage3`, `gtfs-live-feed`,
 * `crawl-queue`, `local-index`, `smart-system-quality`, the six that open a database — and the Node 24
 * jobs were green.
 *
 * So the driver is probed in a **child process** before anything is asked to load it: a segfault costs a
 * process, not the host's event loop. When the probe fails, callers get `node:sqlite` behind the same
 * constructor shape (`DatabaseSync` is in Node since 22.5, and answered correctly under 22.13.1 in the
 * same test that killed `better-sqlite3`), with the small set of differences that matter —
 * `readonly → readOnly`, `fileMustExist` checked in JavaScript, foreign keys off until the SQL asks for
 * them (as better-sqlite3 behaves), booleans bound as 0/1 and `undefined` as `null` — adapted here rather
 * than at the nine call sites.
 *
 * ## Degrading, not crashing
 *
 * The driver stays optional. A host with neither — a slim container without `node:sqlite` — gets a message
 * naming the module and every reason, instead of a native stack trace at import time.
 * `src/tools/gtfs/_gtfs.ts`, `src/core/crawl-queue.ts`, `src/core/local-index.ts` and
 * `src/core/max-platform-tools.ts` each wrap this with their own wording.
 */
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The constructor shape every caller needs; the callers know what their rows look like, not this file. */
export type SqliteConstructor = new (file: string, options?: SqliteOpenOptions) => unknown;

export interface SqliteOpenOptions {
  readonly?: boolean;
  fileMustExist?: boolean;
}

/** Which driver answered the last request — reported so "it works" can say on what. */
export type SqliteDriverName = 'better-sqlite3' | 'node:sqlite';

let lastDriver: SqliteDriverName | undefined;
let lastReason = '';

export function sqliteDriverInfo(): { driver?: SqliteDriverName; reason: string } {
  return { driver: lastDriver, reason: lastReason };
}

const requireFromHere = createRequire(import.meta.url);

/**
 * Whether loading the native addon in THIS Node is safe, decided by trying it somewhere it cannot hurt.
 *
 * The probe is a child process, once per server process, with its own timeout: `better-sqlite3` either
 * loads and answers, or it does not come back. Both outcomes are recorded, because "the driver is
 * unavailable" and "the driver crashed the probe" are different facts to hand a caller.
 */
let probe: { usable: boolean; note: string } | undefined;

function nativeDriverUsable(): { usable: boolean; note: string } {
  if (probe) return probe;
  const forced = process.env.PRO_FETCH_SQLITE_DRIVER;
  if (forced === 'node-sqlite') return (probe = { usable: false, note: 'PRO_FETCH_SQLITE_DRIVER=node-sqlite' });
  if (forced === 'better-sqlite3') return (probe = { usable: true, note: 'PRO_FETCH_SQLITE_DRIVER=better-sqlite3' });
  const run = spawnSync(
    process.execPath,
    [
      '-e',
      // Not just `require`: on the repository's supported floor the module loads and the FIRST query is
      // what segfaults (measured 2026-11-28, Node v22.13.1 — `require('better-sqlite3')` printed
      // "REQUIRE OK", while `new D(':memory:').prepare('select 1').get()` died with exit 139). A probe
      // that only requires would report the driver usable and hand the crash back to this process.
      "const D=require('better-sqlite3');const d=new D(':memory:');d.exec('create table t(a)');d.prepare('insert into t values (?)').run(1);if(d.prepare('select a from t').get().a!==1)process.exit(3);d.close();",
    ],
    {
      cwd: root(),
      encoding: 'utf8',
      timeout: 30_000,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    },
  );
  if (run.error) return (probe = { usable: false, note: 'probe: ' + run.error.message });
  if (run.signal)
    return (probe = { usable: false, note: 'probe: ' + run.signal + ' (native addon killed the child process)' });
  if (run.status !== 0)
    return (probe = {
      usable: false,
      note:
        'probe exited ' +
        run.status +
        ': ' +
        String(run.stderr ?? '')
          .split('\n')[0]!
          .slice(0, 160),
    });
  return (probe = { usable: true, note: '' });
}

/** The repository root, for the probe's cwd. */
function root(): string {
  // `fileURLToPath`, not `URL.pathname`: this repository lives under a non-ASCII path, and the pathname of
  // a file URL is percent-encoded — which hands `spawnSync` a directory that does not exist, and the probe
  // then reports the driver broken because the child could not start. Same trap as
  // `scripts/typecheck-ratchet.mjs:39`.
  return fileURLToPath(new URL('..', import.meta.url));
}

/**
 * The same constructor over `node:sqlite`, for hosts where the native addon cannot be loaded.
 *
 * Only the surface the nine call sites use is reproduced: `prepare(...)` with `all`/`get`/`run`, `exec`,
 * `close`. Two differences are worth naming because they change results rather than throwing:
 * booleans are not bindable in `node:sqlite` (they become 1/0 here, which is what better-sqlite3 stores),
 * and foreign keys are ON by default there but OFF in better-sqlite3 until a `pragma foreign_keys = ON`
 * runs — the repositories' own SQL says that pragma, so the JavaScript default is set to match
 * better-sqlite3 rather than to be locally correct.
 */
export class NodeSqliteCompat {
  constructor(file: string, options: SqliteOpenOptions = {}) {
    // Imported lazily and only after the native probe failed, so a host with better-sqlite3 never sees
    // `node:sqlite`'s experimental warning.
    const mod = requireFromHere('node:sqlite') as { DatabaseSync: new (p: string, o?: object) => unknown };
    if (options.fileMustExist && !existsSync(file)) {
      throw new Error(`SqliteError: unable to open database file (missing): ${file}`);
    }
    this.db = new mod.DatabaseSync(file, {
      readOnly: options.readonly === true,
      enableForeignKeyConstraints: false,
      allowExtension: false,
    }) as SqlishDb;
  }

  private db: SqlishDb;

  prepare(sql: string) {
    const statement = this.db.prepare(sql);
    const bind = (args: unknown[]): unknown[] =>
      args.map((value) => (typeof value === 'boolean' ? Number(value) : value === undefined ? null : value));
    const bindNamed = (value: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, typeof item === 'boolean' ? Number(item) : (item ?? null)]),
      );
    const call = (args: unknown[]) =>
      args.length === 1 && args[0] && typeof args[0] === 'object' && !Buffer.isBuffer(args[0])
        ? [bindNamed(args[0] as Record<string, unknown>)]
        : bind(args);
    return {
      all: (...args: unknown[]) => statement.all(...call(args)) as Record<string, unknown>[],
      get: (...args: unknown[]) => statement.get(...call(args)) as Record<string, unknown> | undefined,
      run: (...args: unknown[]) =>
        statement.run(...call(args)) as { changes: number | bigint; lastInsertRowid: number | bigint },
    };
  }

  exec(sql: string): void {
    this.db.exec(sql);
  }

  close(): void {
    this.db.close();
  }
}

interface SqlishDb {
  prepare(sql: string): {
    all(...args: unknown[]): Record<string, unknown>[];
    get(...args: unknown[]): Record<string, unknown> | undefined;
    run(...args: unknown[]): unknown;
  };
  exec(sql: string): void;
  close(): void;
}

/**
 * The driver's constructor, or a rejection carrying the driver's own error.
 *
 * better-sqlite3 is CommonJS: `require` returns the constructor directly. The `default` branch is kept
 * because a transpiled or interop layer in between would otherwise surface as "not a constructor" with no
 * clue where the function went.
 */
export async function requireSqliteDriver(): Promise<SqliteConstructor> {
  const reasons: string[] = [];
  const probeResult = nativeDriverUsable();

  // The probe is not paranoia: on the repository's own supported floor the load was measured to segfault,
  // and a segfault inside this process takes the caller — or a test worker — with it.
  if (probeResult.usable) {
    const pick = (mod: unknown): SqliteConstructor | undefined => {
      if (typeof mod === 'function') return mod as SqliteConstructor;
      const nested = (mod as { default?: unknown } | undefined)?.default;
      return typeof nested === 'function' ? (nested as SqliteConstructor) : undefined;
    };

    try {
      const ctor = pick(requireFromHere('better-sqlite3'));
      if (ctor) {
        lastDriver = 'better-sqlite3';
        lastReason = '';
        return ctor;
      }
      reasons.push('require: yuklandi, lekin eksport funksiya emas');
    } catch (error) {
      reasons.push('require: ' + reason(error));
    }

    try {
      // A variable specifier on purpose: a literal one makes TypeScript demand type declarations for an
      // optional dependency that has none.
      const specifier = 'better-sqlite3';
      const ctor = pick(await import(specifier));
      if (ctor) {
        lastDriver = 'better-sqlite3';
        lastReason = '';
        return ctor;
      }
      reasons.push('import(): yuklandi, lekin eksport funksiya emas');
    } catch (error) {
      reasons.push('import(): ' + reason(error));
    }
  } else {
    reasons.push(probeResult.note);
  }

  // `node:sqlite` ships with Node itself (since 22.5), so a host that can run this server can usually
  // answer here even when the optional dependency is broken for its ABI.
  try {
    requireFromHere('node:sqlite');
    lastDriver = 'node:sqlite';
    lastReason = 'better-sqlite3 ishlamadi: ' + reasons.join(' | ');
    return NodeSqliteCompat as unknown as SqliteConstructor;
  } catch {
    // Older or stripped builds have no SQLite at all; fall through to the message.
  }

  throw new Error('better-sqlite3 yuklab bo‘lmadi — ' + reasons.join(' | '));
}

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Whether the driver that was chosen can actually build a full-text index.
 *
 * `node:sqlite` in Node 22.13.1 ships SQLite 3.47.2 **built without FTS5** — measured, not inferred:
 * `create virtual table t using fts5(a)` answers `no such module: fts5`. So the fallback driver runs the
 * GTFS and crawl-queue workloads and cannot run the local index, and that has to be said as a capability
 * before a table is attempted, not discovered as a broken tool halfway through a session.
 */
let fts5: boolean | undefined;

export async function sqliteFts5Support(): Promise<boolean> {
  if (fts5 !== undefined) return fts5;
  try {
    const Ctor = (await requireSqliteDriver()) as new (file: string) => { exec(sql: string): void; close(): void };
    const db = new Ctor(':memory:');
    // The FTS5 form matters: `create virtual table t(a) using fts5(a)` is a syntax error in SQLite itself
    // (the column list belongs to the module, not the table), which would report the capability as
    // missing on every host. Measured against better-sqlite3's module list: fts5 present ✓.
    db.exec('create virtual table probe using fts5(a)');
    db.close();
    fts5 = true;
  } catch {
    fts5 = false;
  }
  return fts5;
}
