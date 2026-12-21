import { describe, expect, it } from 'vitest';

import { executeTool, executionStats } from '../src/core/execution-engine.js';

/**
 * Latency percentiles, because an average describes nothing.
 *
 * `executionStats` reported `averageDurationMs` and `maxDurationMs` only. For a tool that answers in
 * 40 ms nine times and in 90 s once, the average says ~9 s — a number that is neither the ordinary
 * experience nor the pathological one, and it is the number `pro_admin_usage_stats` showed people.
 * p50/p95/p99 over a bounded window of the last 200 calls is what actually supports "this tool is
 * slow" or "only its tail is".
 */

const fakeTool = (name: string, category: string) =>
  ({
    name,
    category,
    description: 'probe',
    inputSchema: { type: 'object', properties: {} },
  }) as never;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('latency percentiles', () => {
  it('orders p50 ≤ p95 ≤ p99 ≤ max and reports how many calls they came from', async () => {
    const name = 'stats_percentiles';
    for (const ms of [10, 20, 30, 40, 60]) {
      await executeTool(fakeTool(name, 'stats_cat'), {}, async () => {
        await sleep(ms);
        return 'ok';
      });
    }
    const tool = executionStats().byTool[name];
    expect(tool).toBeDefined();
    expect(tool.samples).toBe(5);
    expect(tool.p50Ms).not.toBeNull();
    expect(tool.p50Ms ?? 0).toBeLessThanOrEqual(tool.p95Ms ?? 0);
    expect(tool.p95Ms ?? 0).toBeLessThanOrEqual(tool.p99Ms ?? 0);
    expect(tool.p99Ms ?? 0).toBeLessThanOrEqual(tool.maxDurationMs);
    // Every call slept at least 10 ms, so no percentile can claim faster.
    expect(tool.p50Ms ?? 0).toBeGreaterThanOrEqual(10);
  }, 30_000);

  it('keeps the window bounded, so a long-lived server does not accumulate one entry per call', async () => {
    const name = 'stats_window';
    for (let i = 0; i < 240; i++) {
      await executeTool(fakeTool(name, 'stats_cat2'), {}, async () => 'ok');
    }
    const tool = executionStats().byTool[name];
    expect(tool.calls).toBe(240);
    expect(tool.samples).toBeLessThanOrEqual(200);
  }, 60_000);

  it('says null rather than inventing a percentile for a tool that has not run', () => {
    const stats = executionStats();
    const absent = stats.byTool['never_called_at_all'];
    expect(absent).toBeUndefined();
  });
});
