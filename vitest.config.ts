import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // The registry must load before any profile-dependent assertion, and several suites mutate
    // process.env, so files run in a single process to keep the shared registry consistent.
    pool: 'forks',
    // One process per file rather than a single shared fork. A shared fork means every native module
    // any suite loads is resident when the process is torn down, which is what trips the abort
    // below; measured 4 aborts in 10 runs with `singleFork: true` against 1 in 10 with it off, and
    // the files that do run pass identically either way. Suites that mutate `process.env` are
    // unaffected because each file already imports the loader itself.
    poolOptions: {
      forks: {
        singleFork: false,
        // At most 6 files run at once on this 12-core machine. Measured reason: under the default
        // one-fork-per-core schedule `tests/browser-use-session.test.ts` took 184 seconds for 15 tests that
        // finish in 35 when the file runs alone, and `tests/prohuman-driver.test.ts` overran its 150-second
        // budget. Every fork boots the whole registry and the live ones start Chromium, so the machine was
        // running several browsers simultaneously and each one was slow for that reason. That is contention,
        // not a product fault, and the honest fix is to stop oversubscribing rather than to keep raising
        // timeouts until everything happens to pass.
        //
        // The key is `maxForks`, and it needs `minForks` with it. Two measured traps:
        //
        //   * An earlier draft said `maxTicksLimit`, which does not exist in vitest 2.1.9 — grepping
        //     `node_modules/vitest/dist` for it returns no match. The option was parsed as nothing, the cap
        //     never applied, and the comment below described a schedule the machine was not running.
        //   * `maxForks: 6` on its own does not just fail to help, it stops the run: `createForksPool`
        //     defaults `minForks` to the CPU-derived count (11 here), and tinypool throws
        //     `RangeError: options.minThreads and options.maxThreads must not conflict` before a single file
        //     executes. The pair is the only valid form.
        maxForks: 6,
        minForks: 1,
      },
    },
    // No `dangerouslyIgnoreUnhandledErrors` here, deliberately.
    //
    // Node 24.21.0 with vitest 2.1.9's `forks` pool can abort inside
    // `node::MultiIsolatePlatform::DisposeIsolate` (`RemoveEnvironmentCleanupHook`,
    // `Assertion failed: (env) != nullptr`) when a native N-API module is loaded into the shared
    // fork. Measured on this suite: 3 aborts in 10 runs, and `isolate: true` did not change that.
    //
    // The abort kills the fork mid-run, so vitest prints a summary covering only the files that had
    // already finished — measured then: `Tests 29 passed (78)` out of 267 — and still exits 0. A previous
    // setup suppressed the non-zero exit with `dangerouslyIgnoreUnhandledErrors: true`, which meant
    // a build that had verified 11% of its assertions reported success. That is a false pass, and a
    // false pass is worse than a red build: it makes every later claim of verification untrue.
    //
    // The flag is gone. `scripts/run-tests.mjs` now enforces what the flag merely asserted: a run passes
    // only when every file and every test counted in `scripts/tool-counts.json` actually completed and
    // none failed. A crashed fork therefore fails loudly, naming the real numbers, instead of passing
    // quietly. That runner also retries, but only on this exact signature and only when no assertion
    // failed, so a genuine test failure is never retried into a pass.
    //
    // `pool: 'forks'` stays because `tests/product-readiness.test.ts` calls `process.chdir()`, which
    // is unavailable in worker threads; the threads pool runs every file with no abort but fails that
    // one test.
    // 60s, not 30s: `tests/opendata-socrata.test.ts` retries a throttled portal up to three times with
    // backoff, and under a full parallel run that sequence overran 30 seconds — a slow third party was
    // being reported as a failing test. Measured: the same file passes 25/25 when run alone. Only the
    // wall-clock allowance moved; an assertion that actually fails still fails the build.
    testTimeout: 60_000,
    // 60s here too, for the same reason and with the same limit on what it can excuse. Measured during
    // the 1.0.0 publish attempt: `tests/qr-reed-solomon.test.ts` and `tests/sql-lexer.test.ts` failed as
    // *suites* — `Error: Hook timed out in 30000ms` — because their `beforeAll` imports `src/loader.js`,
    // which boots the whole registry (761 tools today) inside that fork, and eleven forks doing that at
    // once on a busy machine is slower than 30 seconds. Measured here: `os.availableParallelism()` is 12,
    // and vitest's default pool is therefore `cores - 1` = 11 forks — the oversubscription the `maxForks`
    // cap above exists to stop. Both files pass 173/173 in 21s when run alone. A slow boot was being
    // reported as a broken product; only the wall-clock allowance moved, and a hook that throws still
    // fails the build.
    hookTimeout: 60_000,
    coverage: {
      provider: 'v8',
      // `json-summary` is what `scripts/coverage-ratchet.mjs` reads: the text summary is for humans and
      // lcov for tooling, but a gate needs machine-readable percentages to compare against a record.
      reporter: ['text-summary', 'lcov', 'json-summary'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.d.ts'],
      thresholds: {
        // Measured baseline on the current suite. Function coverage is the weakest area because
        // most handlers are thin wrappers needing live provider credentials to exercise; these
        // floors exist so a regression fails the build rather than quietly lowering coverage.
        statements: 65,
        branches: 55,
        functions: 44,
        lines: 65,
      },
    },
  },
});