#!/usr/bin/env node
/**
 * The coverage ratchet: the recorded percentages must equal the measured ones.
 *
 * ## What the vitest thresholds do not do
 *
 * `vitest.config.ts` floors coverage at statements/branches/functions/lines. A floor stops a collapse and
 * says nothing about a slide: functions sit at 44% here, so a change that loses two points of function
 * coverage while gaining four of line coverage passes every threshold and nobody notices. Worse, a floor
 * can only ever be lowered in a hurry — which is exactly what happens on a Friday.
 *
 * So the recorded number IS the measured number, compared with equality in both directions: coverage that
 * drops fails, and coverage that rises fails too until `npm run coverage:sync` records it. That is the
 * same discipline as `scripts/typecheck-ratchet.mjs` (which this file is deliberately shaped like), and
 * the reason is the same: a gate that tolerates drift in one direction ends up tolerating it in both.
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
  } else if (before > measured[metric]) {
    problems.push(`${metric}: yozilgan ${before}%, o‘lchangan ${measured[metric]}% — qoplama pasaydi`);
  } else if (before < measured[metric]) {
    problems.push(`${metric}: o‘lchangan ${measured[metric]}%, yozilgan ${before}% — oshdi, yozuv yangilanmadi`);
  }
}

if (problems.length) {
  console.error('COVERAGE_RATCHET_FAIL');
  for (const line of problems) console.error('- ' + line);
  console.error('- Ikkala yo‘nalish ham yozuvni talab qiladi: `npm run coverage:sync` (bir o‘zgarishda).');
  process.exit(1);
}

console.log(
  'COVERAGE_RATCHET_PASS ' + METRICS.map((m) => `${m}=${measured[m]}%`).join(' ') + ' (o‘lchangan: v8/json-summary)',
);
