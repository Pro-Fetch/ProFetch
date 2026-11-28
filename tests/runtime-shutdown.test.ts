import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { fetchUrl } from '../src/core/fetcher.js';
import { closeBrowserWithin } from '../src/core/browser-pool.js';
import { closeRuntime } from '../src/core/shutdown.js';
import { hostReachable } from './helpers/liveGate.js';
import { skipBlockWithout } from './helpers/env-guard.js';

/**
 * `closeRuntime()` and the rule that scripts have to call it.
 *
 * ## What is claimed, and what is not
 *
 * undici keeps a connection alive after a request completes, and a keep-alive socket is a handle on the
 * event loop: a script that has already printed its answer still waits for the agent's own timeout before
 * it may end. Releasing it deliberately is the point. Measured here at three hosts the difference was 4 s
 * with the call and 3 s without, so no dramatic hang is being sold — the "eleven minutes" note in the
 * running list came from a workspace probe, not from one of these scripts, and is not repeated as fact.
 * The reason this deserves a guard is the browser half: a pooled Chromium has no timeout at all, which is
 * what `src/server.ts` documents as an orphan holding a profile directory.
 *
 * The cure is one awaited call at the end of a script — exactly the kind of line that vanishes when
 * somebody copies a script and edits it. `scripts/verify-static.mjs` therefore refuses any script that
 * reaches the network, ends by itself, and never releases the runtime. That rule was tested by stripping
 * the call from a copy of `blockprobe.mjs`: the gate failed naming the file, and passed once it was put
 * back.
 *
 * ## What the live case proves
 *
 * The network-gated test below makes a real request and then shuts down. That is the only way to show the
 * dispatcher being closed is not just a function that returns a shape — it has to survive having actually
 * owned a socket. When the host is unreachable the test is skipped by name, never counted as a pass.
 */

// The network case needs a host that answers. Where it does not, the case is skipped and the skip is
// declared: to `scripts/run-tests.mjs` an undeclared skip is a failure, and a declared skip whose tests
// then ran anyway is a guard that stopped guarding — which is why this is `it.skipIf` at collection time
// rather than a `return` inside the test body.
const ONLINE = await hostReachable('https://example.com');
if (!ONLINE) skipBlockWithout('tests/runtime-shutdown.test.ts', 'network', 'example.com javob bermadi', false);

describe('runtime shutdown', () => {
  it('gives up on a browser that never answers, and says so', async () => {
    // Playwright's `browser.close()` takes `{ reason }` and no timeout, so the ceiling has to be raced
    // rather than asked for. A fake is the honest subject: the question is what this process does when
    // the far end stops replying, which is exactly what a hung Chromium is.
    const stuck = { close: () => new Promise(() => {}) } as never;
    const answered = { close: async () => undefined } as never;

    const started = Date.now();
    expect(await closeBrowserWithin(stuck, 300)).toBe(false);
    const took = Date.now() - started;
    expect(took).toBeGreaterThanOrEqual(280);
    expect(took).toBeLessThan(3_000);
    expect(await closeBrowserWithin(answered, 300)).toBe(true);
  });

  it('reports what it released and never throws', async () => {
    const first = await closeRuntime();
    expect(first.dispatchers).toBe(true);
    expect(typeof first.browsers.sessions).toBe('number');
    expect(typeof first.browsers.pool).toBe('number');
    expect(typeof first.browsers.stuck).toBe('number');
    expect(Array.isArray(first.notes)).toBe(true);
  });

  it('is safe to call twice', async () => {
    const again = await closeRuntime();
    const third = await closeRuntime();
    expect(again.dispatchers).toBe(true);
    expect(third.dispatchers).toBe(true);
    expect(third.notes).toEqual(again.notes);
  });

  it.skipIf(!ONLINE)(
    'closes a dispatcher that actually held a connection',
    async () => {
      // The document is irrelevant; the connection it opened is the subject. The narrow limit is here so the
      // test costs a handshake and not a page parse.
      await fetchUrl('https://example.com/', { maxTokens: 8 });
      const started = Date.now();
      const report = await closeRuntime();
      const took = Date.now() - started;
      expect(report.dispatchers, 'dispatcher yopilmadi: ' + took + ' ms').toBe(true);
      // The bound is a hang detector, and its number comes from the slowest machine that runs it, not
      // from the fastest. Measured for the same commit: 8 337 ms and 14 708 ms on two GitHub runners
      // against about 3-4 s here — and splitting the phases is what found the reason: **25 389 ms in the
      // browser half, 1 ms releasing the HTTP pool**. That is `browser.close()` sitting in Playwright's
      // 30 s default for a Chromium that is not answering; the sockets were never the problem.
      //
      // With the close given 5 000 ms of its own (`PRO_FETCH_BROWSER_CLOSE_MS`), the call cannot exceed
      // roughly that plus a handshake, so 10 000 ms still catches both the original 33 296 ms and the
      // 25 389 ms — a ceiling that could be widened until it measures nothing is not a ceiling.
      expect(report.timings.dispatchersMs, 'dispatchers ' + report.timings.dispatchersMs + ' ms').toBeLessThan(2_000);
      expect(
        took,
        `closeRuntime ${took} ms (browsers ${report.timings.browsersMs} ms, dispatchers ${report.timings.dispatchersMs} ms)`,
      ).toBeLessThan(10_000);
      // What IS environment-independent: a second call has no sockets to wait for, so it must not pay
      // the shutdown cost twice. This is the assertion that catches a regression where the pool is
      // rebuilt, or where `close()` is awaited instead of raced.
      const secondStart = Date.now();
      const second = await closeRuntime();
      const secondTook = Date.now() - secondStart;
      expect(second.dispatchers, 'ikkinchi yopish dispatcher qaytarmadi').toBe(true);
      expect(secondTook, `ikkinchi closeRuntime ${secondTook} ms davom etdi`).toBeLessThan(4_000);
    },
    40_000,
  );

  it('is what the server hook uses, so the killed server releases both kinds of handle', () => {
    const server = readFileSync('src/server.ts', 'utf8');
    expect(server).toContain("import { closeRuntime } from './core/shutdown.js'");
    // The hook used to close browsers only, and the sockets it left behind were the same class of bug the
    // scripts had. Checking the call, not the prose, is what keeps it from being "simplified" back.
    expect(server).toMatch(/installShutdownHook[\s\S]*?closeRuntime\(\)/);
    expect(server).not.toMatch(/const \{ closeBrowsers \} = await import/);
  });
});
