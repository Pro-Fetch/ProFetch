/**
 * Waiting for a slot used to be the one part of a call with no budget of its own.
 *
 * `executeTool` took its deadline when the call arrived and checked it *after* the permits were handed
 * over, so a queued call was refused — correctly — but only once the queue moved. A red-team pass measured
 * a call with a 1000 ms budget answering in ~2382 ms on 2026-11-26, and noted the other half of the same
 * defect: under saturation the queue itself is unbounded, both in waiters and in memory.
 *
 * These cases pin the three things that changed: the wait is bounded by the call's own budget, the queue
 * is bounded by a configured depth, and neither refusal is allowed to lose a permit.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { executeTool, executionStats } from '../src/core/execution-engine.js';

const fakeTool = (name: string, category: string) =>
  ({
    name,
    category,
    description: 'probe',
    inputSchema: { type: 'object', properties: {} },
  }) as never;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('a queued call is bounded by its own budget', () => {
  it('refuses about when it said it would, not when the queue happens to move', async () => {
    vi.stubEnv('PRO_FETCH_MAX_CATEGORY_CONCURRENCY', '1');
    vi.stubEnv('PRO_FETCH_TOOL_TIMEOUT_MS', '1000');
    // The stuck holder would release its slot after this grace. The queued call must not wait for it:
    // 1000 ms of budget means an answer near 1000 ms, and the old code answered near 2400 ms instead.
    vi.stubEnv('PRO_FETCH_ABANDON_GRACE_MS', '5000');

    const stuck = executeTool(fakeTool('queue_stuck', 'queue_budget'), {}, () => new Promise(() => {}));
    stuck.catch(() => {});

    const started = Date.now();
    const error = await executeTool(fakeTool('queue_waiter', 'queue_budget'), {}, async () => 'done').then(
      () => null,
      (caught: Error & { executionMetadata?: { errorCode?: string; retryable?: boolean } }) => caught,
    );
    const wall = Date.now() - started;

    expect(error).not.toBeNull();
    expect(error?.message).toContain('tugamadi');
    expect(error?.message).toContain('sloti kutayotib');
    expect(error?.executionMetadata?.errorCode).toBe('TOOL_TIMEOUT');
    // Nothing of the caller's ran, so a retry cannot duplicate a write — even for a mutation-named tool.
    expect(error?.executionMetadata?.retryable).toBe(true);
    expect(wall).toBeGreaterThanOrEqual(900);
    expect(wall).toBeLessThan(1800);
  }, 30_000);

  it('reports who is waiting, so saturation is a number and not a rumour', async () => {
    vi.stubEnv('PRO_FETCH_MAX_CATEGORY_CONCURRENCY', '1');
    vi.stubEnv('PRO_FETCH_TOOL_TIMEOUT_MS', '4000');
    vi.stubEnv('PRO_FETCH_ABANDON_GRACE_MS', '2500');

    const category = 'queue_visible';
    const stuck = executeTool(fakeTool('visible_stuck', category), {}, () => new Promise(() => {}));
    stuck.catch(() => {});
    const waiting = [1, 2].map((index) =>
      executeTool(fakeTool('visible_waiter_' + index, category), {}, async () => 'done').catch(() => 'refused'),
    );

    // Both callers are queued at this instant, which is exactly the state a `queued` counter exists for.
    expect(executionStats().totals.queued).toBeGreaterThanOrEqual(2);
    expect(executionStats().queueByCategory[category]).toBe(2);

    await Promise.all(waiting);
  }, 30_000);
});

describe('the queue has a depth', () => {
  it('refuses a caller it will not be able to serve in time', async () => {
    vi.stubEnv('PRO_FETCH_MAX_CATEGORY_CONCURRENCY', '1');
    vi.stubEnv('PRO_FETCH_MAX_QUEUE', '1');
    vi.stubEnv('PRO_FETCH_TOOL_TIMEOUT_MS', '6000');
    vi.stubEnv('PRO_FETCH_ABANDON_GRACE_MS', '5000');

    const category = 'queue_full';
    const stuck = executeTool(fakeTool('full_stuck', category), {}, () => new Promise(() => {}));
    stuck.catch(() => {});
    const firstWaiter = executeTool(fakeTool('full_waiter_1', category), {}, async () => 'done').catch(() => 'refused');

    const error = await executeTool(fakeTool('full_waiter_2', category), {}, async () => 'done').then(
      () => null,
      (caught: Error & { executionMetadata?: { errorCode?: string; retryable?: boolean } }) => caught,
    );

    expect(error).not.toBeNull();
    expect(error?.message).toContain('navbati to‘lgan');
    expect(error?.executionMetadata?.errorCode).toBe('OVERLOADED');
    expect(error?.executionMetadata?.retryable).toBe(true);
    await firstWaiter;
  }, 30_000);
});

describe('a refusal does not lose a permit', () => {
  it('serves the next call after a queued caller gave up', async () => {
    vi.stubEnv('PRO_FETCH_MAX_CATEGORY_CONCURRENCY', '1');
    vi.stubEnv('PRO_FETCH_TOOL_TIMEOUT_MS', '700');
    vi.stubEnv('PRO_FETCH_ABANDON_GRACE_MS', '250');

    const category = 'permit_after_refusal';
    const stuck = executeTool(fakeTool('permit_stuck', category), {}, () => new Promise(() => {}));
    stuck.catch(() => {});
    await executeTool(fakeTool('permit_waiter', category), {}, async () => 'done').catch(() => 'refused');

    // The abandon grace has now passed, so the stuck handler's slot is force-released. A permit lost in
    // the refusal path would show up here as this call timing out instead of answering.
    vi.stubEnv('PRO_FETCH_TOOL_TIMEOUT_MS', '5000');
    const answered = await executeTool(fakeTool('permit_next', category), {}, async () => 'served').then(
      (outcome) => outcome.value,
      (error: Error) => 'failed: ' + error.message,
    );
    expect(answered).toBe('served');
  }, 30_000);
});
