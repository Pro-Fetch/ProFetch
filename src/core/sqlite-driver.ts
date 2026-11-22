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
 * ## What is deliberately not claimed
 *
 * Why 13.2.0 is missing on those runners at all — never installed, or installed and invisible to the two
 * resolution paths — has not been established from here: the runner log needs a signed-in session. The
 * `Report the optional native drivers` step in `.github/workflows/ci.yml` exists to say which it is on the
 * next run, and the suites that need the driver declare an environment skip (`tests/helpers/env-guard.ts`)
 * so an absent optional dependency is not read as forty broken tests.
 *
 * ## Degrading, not crashing
 *
 * The driver stays optional. A host without it — a slim container, a failed install — gets a message
 * naming the module and both reasons, instead of a native stack trace at import time.
 * `src/tools/gtfs/_gtfs.ts`, `src/core/crawl-queue.ts`, `src/core/local-index.ts` and
 * `src/core/max-platform-tools.ts` each wrap this with their own wording.
 */
import { createRequire } from 'node:module';

/** The constructor shape every caller needs; the callers know what their rows look like, not this file. */
export type SqliteConstructor = new (file: string) => unknown;

const requireFromHere = createRequire(import.meta.url);

/**
 * The driver's constructor, or a rejection carrying the driver's own error.
 *
 * better-sqlite3 is CommonJS: `require` returns the constructor directly. The `default` branch is kept
 * because a transpiled or interop layer in between would otherwise surface as "not a constructor" with no
 * clue where the function went.
 */
export async function requireSqliteDriver(): Promise<SqliteConstructor> {
  const reasons: string[] = [];

  // `require` hands back the constructor itself; the `default` branch is kept because an interop layer in
  // between would otherwise surface as "not a function" with no clue where the export went.
  const pick = (mod: unknown): SqliteConstructor | undefined => {
    if (typeof mod === 'function') return mod as SqliteConstructor;
    const nested = (mod as { default?: unknown } | undefined)?.default;
    return typeof nested === 'function' ? (nested as SqliteConstructor) : undefined;
  };

  try {
    const ctor = pick(requireFromHere('better-sqlite3'));
    if (ctor) return ctor;
    reasons.push('require: yuklandi, lekin eksport funksiya emas');
  } catch (error) {
    reasons.push('require: ' + reason(error));
  }

  try {
    // A variable specifier on purpose: a literal one makes TypeScript demand type declarations for an
    // optional dependency that has none.
    const specifier = 'better-sqlite3';
    const ctor = pick(await import(specifier));
    if (ctor) return ctor;
    reasons.push('import(): yuklandi, lekin eksport funksiya emas');
  } catch (error) {
    reasons.push('import(): ' + reason(error));
  }

  throw new Error('better-sqlite3 yuklab bo‘lmadi — ' + reasons.join(' | '));
}

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
