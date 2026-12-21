import { describe, expect, it } from 'vitest';

import { evaluateSummary, teardownFaultVerdict } from '../scripts/vitest-summary.mjs';

/**
 * The one case where a non-zero vitest exit must still be reported as a pass.
 *
 * Vitest 2.1.9 on Node 24 and 22.13.1 sometimes dies in worker teardown AFTER every file and every
 * assertion finished — `vitest.config.ts` documents that fault and `scripts/run-tests.mjs` retries it
 * three times. When all three retries die the same way, the build was red over a process-exit detail
 * while the actual verdict ("134 files ran, 2130 tests passed, nothing failed") was green.
 *
 * The line this holds is narrow on purpose: completeness is what makes the exit code ignorable, and a
 * truncated run stays a failure. That is the same property the runner was written to enforce — the
 * "Tests 29 passed (78)" build that looked green — so these tests assert both directions.
 */

const MANIFEST = { expectedTestFiles: 3, expectedTests: 40 };
const summary = (overrides: { abortLine?: string } = {}) =>
  [
    ' ✓ tests/a.test.ts (10 tests) 100ms',
    ' ✓ tests/b.test.ts (15 tests) 200ms',
    ' ✓ tests/c.test.ts (15 tests) 90ms',
    ' Test Files  3 passed (3)',
    '      Tests  40 passed (40)',
    overrides.abortLine ?? '',
  ]
    .filter(Boolean)
    .join('\n');

describe('teardownFaultVerdict', () => {
  it('accepts a complete, clean run that died at teardown with a known signature', () => {
    const result = evaluateSummary(
      summary({ abortLine: '⎯⎯ Unhandled Error ⎯⎯\nError: Worker exited unexpectedly' }),
      MANIFEST,
    );
    expect(result.failures).toEqual([]);
    expect(result.nativeAbort).toBe(true);
    expect(teardownFaultVerdict(result, { exitCode: 1 })).toBe(true);
  });

  it('refuses a run that lost files, however clean the rest looks', () => {
    const truncated = [
      ' ✓ tests/a.test.ts (10 tests) 100ms',
      ' Test Files  1 passed (3)',
      '      Tests  10 passed (40)',
    ].join('\n');
    const result = evaluateSummary(`${truncated}\nError: Worker exited unexpectedly`, MANIFEST);
    expect(result.failures.length).toBeGreaterThan(0);
    expect(teardownFaultVerdict(result, { exitCode: 1 })).toBe(false);
  });

  it('refuses an exit code that has no abort signature to explain it', () => {
    const result = evaluateSummary(summary(), MANIFEST);
    expect(result.nativeAbort).toBe(false);
    expect(teardownFaultVerdict(result, { exitCode: 1 })).toBe(false);
  });

  it('refuses a summary that never arrived, and a zero exit code (nothing to forgive)', () => {
    expect(teardownFaultVerdict(evaluateSummary('', MANIFEST), { exitCode: 1 })).toBe(false);
    expect(teardownFaultVerdict(evaluateSummary(summary(), MANIFEST), { exitCode: 0 })).toBe(false);
  });

  it('refuses a run whose tests failed even if the process also aborted', () => {
    const failing = [
      ' ✓ tests/a.test.ts (10 tests) 100ms',
      ' × tests/b.test.ts (15 tests)',
      ' Test Files  2 passed (3)',
      '      Tests  1 failed | 39 passed (40)',
      'Error: Worker exited unexpectedly',
    ].join('\n');
    const result = evaluateSummary(failing, MANIFEST);
    expect(result.failures.length).toBeGreaterThan(0);
    expect(teardownFaultVerdict(result, { exitCode: 1 })).toBe(false);
  });

  it('is null-safe when the summary module returns nothing', () => {
    expect(teardownFaultVerdict(undefined, { exitCode: 1 })).toBe(false);
    expect(teardownFaultVerdict({ failures: [] }, { exitCode: 1 })).toBe(false);
  });
});
