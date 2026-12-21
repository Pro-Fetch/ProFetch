#!/usr/bin/env node
/**
 * Run one CI step, and name it in an annotation when it fails.
 *
 * The reason is practical rather than elegant: a failed GitHub Actions log needs a signed-in session to
 * read, and a check-run annotation does not. Every diagnosis this repository has made of its own CI (the
 * six vanished test files, the 25-second shutdown, the Node 22-only failure pattern) came from annotation
 * text that `npm test` printed — never from a log. Steps that fail before or after the suite were
 * therefore invisible: two runs failed in three minutes and nothing said which step.
 *
 * So each step runs through here. On failure it emits `::error` with the step's own name and the exit
 * status (including the signal, which is how an abort differs from a non-zero exit), then rethrows the
 * same code so the job still fails exactly as it did before.
 */
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const label = process.argv[2] ?? 'step';
const command = process.argv.slice(3).join(' ');

if (!command) {
  console.error(`::error title=ci-step::ishlatish uchun buyruq kerak: node scripts/ci-step.mjs "label" <command>`);
  process.exit(2);
}

const run = spawnSync(command, { shell: true, stdio: 'inherit' });

if (run.error) {
  console.error(`::error title=${label}::jarayon umuman olmadi: ${run.error.message}`);
  process.exit(1);
}

if (run.status !== 0) {
  const how = run.signal ? `signal ${run.signal}` : `exit ${run.status}`;
  console.error(`::error title=${label}::qadam yiqildi (${how}) — buyruq: ${command}`);
  process.exit(run.status ?? 1);
}

process.exit(0);
