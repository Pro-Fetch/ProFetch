import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Every skip in this suite must announce itself.
 *
 * `scripts/run-tests.mjs` treats an undeclared skip as a failure — the rule exists because a suite where
 * a third of the assertions silently never ran reports a green build that means nothing. The same rule
 * cuts the other way in practice: a machine without network, without OpenSSL, or without a native driver
 * skips legitimately, and if that skip is not declared the CI job goes red with a `TEST_RUN_FAIL` and
 * nothing to point at. Three jobs on three operating systems failed exactly that way before this file
 * existed.
 *
 * So the convention is enforced where it is written: a test file that can skip has to import the
 * declaration helper. This is a lint, not a behaviour test — it catches the next author who adds
 * `describe.skipIf` and forgets the line the runner is looking for.
 */

const SKIP_PATTERNS = [/\.skipIf\(/, /\bctx\.skip\(/, /\bcontext\.skip\(/, /\bskipIfUnreachable\(/];
const DECLARE_PATTERNS = [/declareEnvSkip/, /skipBlockWithout/, /skipIfUnreachable\([^)]*,\s*FILE\s*\)/];

const files = readdirSync('tests')
  .filter((name) => name.endsWith('.test.ts'))
  .map((name) => 'tests/' + name);

describe('skips are declared', () => {
  it('the scan is not vacuous', () => {
    const skipping = files.filter((file) => SKIP_PATTERNS.some((pattern) => pattern.test(readFileSync(file, 'utf8'))));
    expect(skipping.length).toBeGreaterThanOrEqual(8);
  });

  it('every file that can skip announces it to the runner', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      if (!SKIP_PATTERNS.some((pattern) => pattern.test(source))) continue;
      // `tests/helpers/env-guard.ts` is the declaration itself, and `live-gate.test.ts` unit-tests the
      // helper with fake messages — declaring there would claim skips that never happen.
      if (source.includes('from ./helpers/env-guard.js') && !/skipIf\(|ctx\.skip\(|context\.skip\(/.test(source))
        continue;
      if (DECLARE_PATTERNS.some((pattern) => pattern.test(source))) continue;
      offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});
