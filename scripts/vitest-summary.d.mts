// Types for `vitest-summary.mjs`, the module that decides whether a test run was complete.
//
// The script stays JavaScript — it runs inside `npm test`, before any build step, and it has to keep
// working when the repository is mid-refactor. What it must not be is invisible to the checker: this is
// the code that turns a transcript into "the suite passed", and a test that calls it through an untyped
// import asserts against fields nobody promised.

export interface SummaryCounts {
  passed: number;
  failed: number;
  skipped: number;
  total: number;
}

export interface DeclaredSkip {
  file: string;
  capability: string;
  reason: string;
}

export interface ParsedSummary {
  files: SummaryCounts | null;
  tests: SummaryCounts | null;
  envSkips: DeclaredSkip[];
  nativeAbort: boolean;
  abortSignature: string;
}

export interface EvaluatedSummary extends ParsedSummary {
  failures: string[];
  reportedFiles: number | null;
  reportedTests: number | null;
  skippedTests: number;
  failedFiles: number;
  failedTests: number;
  completedFiles: number | null;
  completedTests: number | null;
  manifestStale: boolean;
}

/** Read vitest's own output: totals, declared skips and the signature of a worker that died. */
export declare function parseSummary(output: string): ParsedSummary;

/** Compare that reading with the recorded manifest and list every reason the run is not trustworthy. */
export declare function evaluateSummary(
  output: string,
  expectations: { expectedTestFiles: number; expectedTests: number },
): EvaluatedSummary;

/**
 * Whether a non-zero vitest exit may still be reported as a pass. See the doc comment for the terms.
 *
 * The result is `Partial` because the function is written to survive a summary that never arrived:
 * `undefined`, an object with no `failures`, or counts that were never printed all answer `false`
 * rather than throwing, and a test has to be able to hand it each of those.
 */
export declare function teardownFaultVerdict(
  result: Partial<EvaluatedSummary> | undefined,
  options: { exitCode: number | null },
): boolean;
