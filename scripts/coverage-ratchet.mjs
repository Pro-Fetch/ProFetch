#!/usr/bin/env node
/**
 * The coverage ratchet: measured coverage may not fall silently below the recorded floor.
 *
 * ## What the vitest thresholds do not do
 *
 * `vitest.config.ts` floors coverage at statements/branches/functions/lines. A floor stops a collapse and
 * says nothing about a slide: the recorded floors are 65/55/44/65 while the measured suite is
 * **77.9 / 74.4 / 75.8 / 77.9** (v8, 2026-11-28) — a function floor thirty-one points under reality
 * protects nothing, and lowering it in a hurry is exactly what happens on a Friday.
 *
 * So the recorded numbers are the measured ones, and the gate is directional: **more than half a point
 * below the record fails; anything above it passes, with a note asking for `coverage:sync`** so the gain
 * becomes the new floor. Equality in both directions was tried first and broke the day it shipped —
 * Actions run #205's Linux coverage job failed against a record measured on Windows, because
 * platform-dependent suites skip differently and the percentages move by tenths. A gate that fails for
 * the operating system it ran on is a gate someone turns off.
 *
 * ## Where the numbers come from
 *
 * `coverage/coverage-summary.json`, produced by `npm run test:coverage` (the `json-summary` reporter in
 * `vitest.config.ts`). This script reads only; it never runs the suite, so it costs nothing to call after
 * the coverage job has already paid for the run.
 *
 * Run: `npm run coverage:check` (gate) · `npm run coverage:sync` (record what was measured)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const summaryPath = path.join(root, 'coverage', 'coverage-summary.json');
const recordPath = path.join(root, 'scripts', 'coverage-record.json');
const SYNC = process.argv.includes('--sync');

/** The four vitest reports `json-summary` carries per metric; only percentages are gated. */
const METRICS = ['statements', 'branches', 'functions', 'lines'];

/**
 * How far below the record a measurement may fall before it is a failure. Half a point absorbs the
 * jitter between runs (a timing-dependent test that skips, a fixture whose branch count moves) without
 * letting real erosion through.
 */
const TOLERANCE = 0.5;

if (!existsSync(summaryPath)) {
  console.error('COVERAGE_RATCHET_FAIL');
  console.error('- coverage/coverage-summary.json yo‘q — avval `npm run test:coverage` ishga tushiring.');
  console.error('- Darvoza o‘lchamagan sonni solishtirmaydi.');
  process.exit(1);
}

const summary = JSON.parse(readFileSync(summaryPath, 'utf8'));
const measured = {};
for (const metric of METRICS) {
  const entry = summary.total?.[metric];
  if (!entry || typeof entry.pct !== 'number') {
    console.error('COVERAGE_RATCHET_FAIL');
    console.error(`- coverage-summary.json ichida total.${metric}.pct yo‘q — format o‘zgargan.`);
    process.exit(1);
  }
  // One decimal, because v8's percentages jitter in the fourth place between runs on the same code, and a
  // gate that fails on jitter gets switched off.
  measured[metric] = Math.round(entry.pct * 10) / 10;
}

const recorded = existsSync(recordPath) ? JSON.parse(readFileSync(recordPath, 'utf8')) : null;
if (!SYNC && !recorded) {
  console.error('COVERAGE_RATCHET_FAIL');
  console.error(
    '- scripts/coverage-record.json yo‘q — darvoza bo‘sh narsa bilan solishtirmaydi: `npm run coverage:sync`.',
  );
  process.exit(1);
}

if (SYNC) {
  writeFileSync(
    recordPath,
    JSON.stringify(
      {
        note: "O'lchanadi, qo'lda yozilmaydi. `npm run coverage:check` shu sonlar bilan solishtiradi.",
        source: 'coverage/coverage-summary.json (vitest json-summary, v8 provider)',
        generatedFrom: 'npm run test:coverage',
        measured,
      },
      null,
      2,
    ) + '\n',
    'utf8',
  );
  const moved = METRICS.map((m) => `${m} ${recorded?.measured?.[m] ?? '—'} -> ${measured[m]}`).join(', ');
  console.log(`coverage-ratchet: yozildi — ${moved}`);
  process.exit(0);
}

const problems = [];
for (const metric of METRICS) {
  const before = recorded.measured?.[metric];
  if (typeof before !== 'number') {
    problems.push(`${metric}: yozuvda son yo‘q, o‘lchangan ${measured[metric]}`);
  } else if (before - measured[metric] > TOLERANCE) {
    problems.push(
      `${metric}: yozilgan ${before}%, o‘lchangan ${measured[metric]}% — qoplama ${TOLERANCE} punktdan ko‘p pasaydi`,
    );
  }
  // An increase is not a failure. The first version demanded equality in both directions and broke the
  // same day it shipped: the record came from a Windows run, the CI job runs on Linux, and the two
  // differ by tenths because platform-dependent suites skip differently. A gate that fails for the
  // operating system it happens to run on is a gate someone switches off. The rule now is directional:
  // never silently below the record, freely above it — and re-recording turns that gain into the new
  // floor, which is the point of a ratchet.
}

if (problems.length) {
  console.error('COVERAGE_RATCHET_FAIL');
  for (const line of problems) console.error('- ' + line);
  console.error('- Qoplama yozilgan past chegara ostiga tushdi. `npm run coverage:sync` — faqat qasddan.');
  process.exit(1);
}

console.log(
  'COVERAGE_RATCHET_PASS ' + METRICS.map((m) => `${m}=${measured[m]}%`).join(' ') + ' (o‘lchangan: v8/json-summary)',
);

// A rise is allowed through, but it has to be visible: without this line the record quietly keeps an
// old, lower floor and the ratchet stops defending the coverage that actually exists.
const gained = METRICS.filter((m) => measured[m] - (recorded.measured?.[m] ?? 0) > TOLERANCE);
if (gained.length) {
  console.log(
    `note: ${gained.map((m) => `${m} ${recorded.measured[m]}% -> ${measured[m]}%`).join(', ')} — ` +
      '`npm run coverage:sync` bilan yangi past chegarani yozib qo‘ying.',
  );
}
