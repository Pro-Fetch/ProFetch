import { randomUUID } from 'node:crypto';
import { log } from './log.js';
import { assertToolAllowed } from './security-policy.js';
import { isMutationTool } from './tool-classification.js';
import { boundedEnv } from './bounded-env.js';
import type { ToolDefinition } from './types.js';

interface Waiter {
  resolve: (release: () => void) => void;
  reject?: (error: unknown) => void;
}

/** How long a single call may wait in a queue for a slot, taken from the environment. */
function queueLimit(): { maxWaitMs: number; maxQueue: number } {
  return {
    maxWaitMs: boundedEnv('PRO_FETCH_MAX_QUEUE_WAIT_MS', 590_000, 0, 86_400_000),
    maxQueue: boundedEnv('PRO_FETCH_MAX_QUEUE', 512, 1, 1_000_000),
  };
}

class Semaphore {
  private active = 0;
  private readonly queue: Waiter[] = [];
  constructor(
    private readonly limit: number,
    private readonly label: string,
  ) {}

  /**
   * Take a slot, or give up by `deadline`.
   *
   * Without the deadline the semaphore was the one part of a call that had no budget of its own: a call
   * that queued behind a stuck handler simply waited. `executeTool` does check its deadline *after* it is
   * handed the permit, and that check is what a red-team pass measured on 2026-11-26 — a call with a
   * 1000 ms budget answered in ~2382 ms — so the wait was bounded only by the queue draining, not by the
   * timeout the caller was told about. Under saturation the queue is also unbounded memory.
   *
   * A waiter that gives up removes itself, so the permit it was waiting for still goes to somebody else
   * (`active` was never incremented for it, and the releaser hands permits forward by `shift`).
   */
  acquire(deadline = Number.POSITIVE_INFINITY): Promise<() => void> {
    return new Promise((resolve, reject) => {
      if (this.active < this.limit) {
        this.active++;
        resolve(this.releaser());
        return;
      }
      if (this.queue.length >= queueLimit().maxQueue) {
        reject(
          new ExecutionError(
            `${this.label} navbati to‘lgan (${this.queue.length} chaqiruv kutmoqda) — qabul qilinmadi.`,
            'OVERLOADED',
            true,
          ),
        );
        return;
      }
      const waiter: Waiter = { resolve, reject };
      this.queue.push(waiter);
      const giveUp = () => {
        const index = this.queue.indexOf(waiter);
        if (index >= 0) this.queue.splice(index, 1);
        waiter.reject?.(
          new ExecutionError(
            `${this.label} sloti kutayotib vaqt tugdi (navbatda ${this.queue.length + 1} ta).`,
            'QUEUE_TIMEOUT',
            true,
          ),
        );
      };
      // Two ceilings, whichever comes first: the call's own deadline and the operator's queue-wait cap.
      // `PRO_FETCH_MAX_QUEUE_WAIT_MS=0` therefore means "no queueing at all", which is a legitimate
      // deployment choice for a server that would rather refuse than accumulate callers.
      const ms = Number.isFinite(deadline)
        ? Math.min(Math.max(0, deadline - Date.now()), queueLimit().maxWaitMs)
        : queueLimit().maxWaitMs;
      const timer = setTimeout(giveUp, ms);
      // An unref'd timer cannot be what keeps the process alive while a queue is stuck, and the whole
      // point of this change is that a stuck queue must not hold anything open.
      timer.unref?.();
      waiter.resolve = (release) => {
        clearTimeout(timer);
        resolve(release);
      };
    });
  }

  /** What is waiting right now — for diagnostics, so a saturated category is visible. */
  depth(): number {
    return this.queue.length;
  }

  private releaser(): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const next = this.queue.shift();
      if (next) next.resolve(this.releaser());
      else this.active = Math.max(0, this.active - 1);
    };
  }
}

export class ExecutionError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly retryable = false,
  ) {
    super(message);
    this.name = 'ExecutionError';
  }
}

const globalGate = new Semaphore(boundedEnv('PRO_FETCH_MAX_CONCURRENCY', 64, 1, 4096), 'global');
const categoryGates = new Map<string, Semaphore>();
const counters = new Map<
  string,
  {
    calls: number;
    success: number;
    errors: number;
    timeouts: number;
    totalDurationMs: number;
    maxDurationMs: number;
    lastStatus: string;
    lastRunAt?: string;
  }
>();
const inFlight = new Map<string, number>();

/**
 * The most recent durations per tool, for percentiles.
 *
 * `averageDurationMs` was the only latency figure anyone could ask for, and an average over a tool that
 * answers in 40 ms nine times and in 90 s once reports "9 s" — which describes neither the normal call
 * nor the pathological one. A bounded window keeps the tail visible without keeping history forever:
 * 200 samples per tool at 771 tools is a few hundred kilobytes, and a long-running server is exactly
 * where an unbounded array of numbers would be the problem.
 */
const SAMPLE_WINDOW = 200;
const durationSamples = new Map<string, number[]>();

function observeDuration(name: string, stats: { maxDurationMs: number }, durationMs: number): void {
  stats.maxDurationMs = Math.max(stats.maxDurationMs, durationMs);
  let samples = durationSamples.get(name);
  if (!samples) {
    samples = [];
    durationSamples.set(name, samples);
  }
  samples.push(durationMs);
  if (samples.length > SAMPLE_WINDOW) samples.splice(0, samples.length - SAMPLE_WINDOW);
}

/** Nearest-rank percentile over the recorded window; `null` when nothing has run yet. */
function percentile(samples: number[] | undefined, p: number): number | null {
  if (!samples || samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index] ?? null;
}

function gateFor(category: string): Semaphore {
  let gate = categoryGates.get(category);
  if (!gate) {
    gate = new Semaphore(boundedEnv('PRO_FETCH_MAX_CATEGORY_CONCURRENCY', 16, 1, 2048), `kategoriya ${category}`);
    categoryGates.set(category, gate);
  }
  return gate;
}

function metric(name: string) {
  let item = counters.get(name);
  if (!item) {
    item = { calls: 0, success: 0, errors: 0, timeouts: 0, totalDurationMs: 0, maxDurationMs: 0, lastStatus: 'never' };
    counters.set(name, item);
  }
  return item;
}

export interface ExecutionMetadata {
  requestId: string;
  tool: string;
  category: string;
  durationMs: number;
  status: 'success' | 'error' | 'timeout';
  /**
   * Whether the call succeeded, as opposed to having thrown.
   *
   * Distinct from `status === 'success'` in one case only: a handler that *returned* `isError: true`
   * resolved normally, so there was no exception to catch, and it used to be counted as a success. The
   * field exists so a log line, the stats counters and what the caller actually received cannot be read
   * three different ways.
   */
  ok?: boolean;
  retryable?: boolean;
  errorCode?: string;
}

export async function executeTool<T>(
  tool: ToolDefinition,
  input: Record<string, unknown>,
  handler: () => Promise<T>,
): Promise<{ value: T; metadata: ExecutionMetadata }> {
  const requestId = randomUUID();
  const started = Date.now();
  const stats = metric(tool.name);
  stats.calls++;
  stats.lastRunAt = new Date(started).toISOString();

  // The timeout is the call's budget, and the budget covers the wait for a slot.
  //
  // The timer used to be armed after both gates were acquired, so a call that queued behind a busy
  // category started its timeout only once it was running. Measured: with a 1200 ms timeout and a
  // category capacity of one, a call that queued behind a stuck handler waited 1418 ms and then ran
  // with a fresh 1200 ms timer - 1418 ms of waiting plus the handler's own time, against a timeout
  // the tool had named as 1200 ms. The deadline is now taken when the call arrives, and a call
  // whose budget was spent waiting is refused rather than run.
  const timeoutMs = boundedEnv('PRO_FETCH_TOOL_TIMEOUT_MS', 600_000, 1_000, 86_400_000);
  const deadline = started + timeoutMs;

  try {
    assertToolAllowed(tool, input);
  } catch (error) {
    const durationMs = Date.now() - started;
    stats.errors++;
    stats.totalDurationMs += durationMs;
    observeDuration(tool.name, stats, durationMs);
    stats.lastStatus = 'error';
    const code =
      error instanceof Error && 'code' in error ? String((error as Error & { code?: unknown }).code) : 'POLICY_BLOCKED';
    const metadata: ExecutionMetadata = {
      requestId,
      tool: tool.name,
      category: tool.category,
      durationMs,
      status: 'error',
      retryable: false,
      errorCode: code,
    };
    log(JSON.stringify({ event: 'tool.blocked', ...metadata }));
    throw Object.assign(error instanceof Error ? error : new Error(String(error)), {
      executionMetadata: metadata,
      code,
      retryable: false,
    });
  }

  // One path records a call that did not succeed, whether it died waiting for a slot, raced the timer, or
  // threw inside the handler. Duplicated below the handler for a while, which is how a queue failure
  // would have reached the caller with no `executionMetadata` and no counter.
  const refuse: (error: unknown) => never = (error) => {
    const durationMs = Date.now() - started;
    const isTimeout = error instanceof ExecutionError && error.code === 'TOOL_TIMEOUT';
    stats.errors++;
    if (isTimeout) stats.timeouts++;
    stats.totalDurationMs += durationMs;
    observeDuration(tool.name, stats, durationMs);
    stats.lastStatus = isTimeout ? 'timeout' : 'error';
    const code =
      error instanceof ExecutionError
        ? error.code
        : error instanceof Error && 'code' in error
          ? String((error as Error & { code?: unknown }).code)
          : 'TOOL_EXECUTION_ERROR';
    const retryable =
      error instanceof ExecutionError
        ? error.retryable
        : error instanceof Error && 'retryable' in error
          ? Boolean((error as Error & { retryable?: unknown }).retryable)
          : false;
    const metadata: ExecutionMetadata = {
      requestId,
      tool: tool.name,
      category: tool.category,
      durationMs,
      status: isTimeout ? 'timeout' : 'error',
      retryable,
      errorCode: code,
    };
    log(JSON.stringify({ event: 'tool.error', ...metadata }));
    throw Object.assign(error instanceof Error ? error : new Error(String(error)), { executionMetadata: metadata });
  };

  let categoryRelease: (() => void) | undefined;
  let globalRelease: (() => void) | undefined;
  try {
    // Both waits are paid for out of the call's own budget, which is what makes the deadline mean
    // something: the timer used to start after the permits arrived, so waiting was free and unbounded.
    categoryRelease = await gateFor(tool.category).acquire(deadline);
    globalRelease = await globalGate.acquire(deadline);
  } catch (error) {
    // A permit the first gate handed over has to go back even though the second one gave up waiting.
    categoryRelease?.();
    globalRelease?.();
    // The queue said why; this says which call it was and what it was worth, in the same sentence every
    // other timeout in this file uses, so a caller matching `tugamadi` still matches.
    //
    // Always retryable, including for a mutation: the handler was never entered, so there is nothing to
    // duplicate. That is the distinction the timeout *during* a handler makes, and it is why the two
    // cannot share one `retryable` expression.
    if (error instanceof ExecutionError && error.code === 'OVERLOADED') refuse(error);
    refuse(
      new ExecutionError(
        `Tool ${tool.name} ${timeoutMs} ms ichida tugamadi — ${error instanceof Error ? error.message : String(error)}`,
        'TOOL_TIMEOUT',
        true,
      ),
    );
  }
  const categoryPermit = categoryRelease as () => void;
  const globalPermit = globalRelease as () => void;
  try {
    inFlight.set(tool.category, (inFlight.get(tool.category) ?? 0) + 1);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let abandonTimer: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      if (abandonTimer) clearTimeout(abandonTimer);
      const left = Math.max(0, (inFlight.get(tool.category) ?? 1) - 1);
      if (left === 0) inFlight.delete(tool.category);
      else inFlight.set(tool.category, left);
      globalPermit();
      categoryPermit();
    };

    // The budget may already be spent: the call waited for a slot, and the deadline arrived while the
    // permit was on its way. Nothing of the caller's ran, so a retry cannot duplicate anything — unlike a
    // timeout during the handler, where a write may be half-done.
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      release();
      refuse(
        new ExecutionError(
          `Tool ${tool.name} ${timeoutMs} ms ichida tugamadi (slot kutishida vaqt tugdi).`,
          'TOOL_TIMEOUT',
          true,
        ),
      );
    }

    const operation = Promise.resolve().then(handler);
    operation.then(
      () => {
        if (timedOut) release();
      },
      () => {
        if (timedOut) release();
      },
    );
    try {
      const value = await Promise.race([
        operation,
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            timedOut = true;
            // Handlers are not cancellable, so slots stay reserved while a timed-out handler is still
            // running (prevents over-commit). That reservation is bounded: a handler that never settles
            // must not hold a category/global slot forever, so force-release after a grace period.
            const graceMs = boundedEnv('PRO_FETCH_ABANDON_GRACE_MS', 60_000, 100, 3_600_000);
            abandonTimer = setTimeout(() => {
              if (!released)
                log(
                  JSON.stringify({
                    event: 'tool.abandoned',
                    requestId,
                    tool: tool.name,
                    category: tool.category,
                    graceMs,
                  }),
                );
              release();
            }, graceMs);
            abandonTimer.unref?.();
            // A timed-out mutation is not retryable. The handler is still running - `Promise.race` does not cancel
            // it - so a retry would start a second copy of an operation that may have already done part of
            // its work. For a write that means a duplicate: two rows, two files, two messages sent because
            // the first was slow rather than absent. A read can be retried freely; a write cannot be
            // retried safely.
            //
            // Measured before this: `TOOL_TIMEOUT` was marked `retryable: true` for every tool, so a
            // client that retried a timed-out `task_create` could create two tasks. The timeout error
            // said "retry me" about an operation whose outcome was unknown.
            const retryable = !isMutationTool(tool.name);
            reject(new ExecutionError(`Tool ${tool.name} ${timeoutMs} ms ichida tugamadi.`, 'TOOL_TIMEOUT', retryable));
          }, remaining);
        }),
      ]);
      const durationMs = Date.now() - started;
      // A handler that answered with `isError: true` did not succeed. It resolved, so there was no
      // exception to catch, but the work failed - and `dispatch()` already reported `ok: false` for it.
      // Counting it as a success here meant the monitoring counters and the caller's own result
      // disagreed: a dashboard could report a 100% success rate over a run in which every call failed.
      const reportedFailure =
        value !== null && typeof value === 'object' && (value as { isError?: unknown }).isError === true;
      if (reportedFailure) {
        stats.errors++;
      } else {
        stats.success++;
      }
      stats.totalDurationMs += durationMs;
      observeDuration(tool.name, stats, durationMs);
      stats.lastStatus = reportedFailure ? 'error' : 'success';
      const metadata: ExecutionMetadata = {
        requestId,
        tool: tool.name,
        category: tool.category,
        durationMs,
        status: reportedFailure ? 'error' : 'success',
        ok: !reportedFailure,
      };
      log(JSON.stringify({ event: 'tool.complete', ...metadata }));
      return { value, metadata };
    } catch (error) {
      refuse(error);
    } finally {
      if (timer) clearTimeout(timer);
      if (!timedOut) release();
    }
  } catch (error) {
    // Policy rejection occurs before execution slots are acquired; release is handled above only
    // after both gates have been acquired. An assertion thrown before acquisition reaches here.
    throw error;
  }
  // Unreachable in every path above — each one returns a value or throws through `refuse` — but the
  // checker does not follow a `never`-typed local, and an implicit `undefined` leaving an execution
  // path would be a worse bug than an explicit "this line should not run".
  throw new ExecutionError('executeTool: natijalanmagan ichki yo‘lga tushdi', 'TOOL_EXECUTION_ERROR', false);
}

export function executionStats(): {
  totals: { calls: number; success: number; errors: number; timeouts: number; inFlight: number; queued: number };
  byTool: Record<
    string,
    {
      calls: number;
      success: number;
      errors: number;
      timeouts: number;
      averageDurationMs: number;
      maxDurationMs: number;
      lastStatus: string;
      lastRunAt?: string;
      /** Nearest-rank percentiles over the last 200 calls, `null` until that many exist. */
      p50Ms: number | null;
      p95Ms: number | null;
      p99Ms: number | null;
      /** How many calls the percentiles are computed from — a 1-sample p95 is not a latency figure. */
      samples: number;
    }
  >;
  inFlightByCategory: Record<string, number>;
  /** Who is waiting for a slot, by category. A saturation that is not counted is only noticed as a hang. */
  queueByCategory: Record<string, number>;
  /**
   * The five tools with the worst p95, and how many calls that came from.
   *
   * `byTool` carries 771 entries, so answering "what is slow right now" meant the caller sorting them.
   * The samples count travels with the number on purpose: a p95 from three calls is a hint, not a
   * measurement, and the reader has to be able to tell the two apart without a second query.
   */
  slowest: Array<{ tool: string; p95Ms: number; samples: number; calls: number }>;
} {
  const values = Array.from(counters.values());
  const totals = values.reduce(
    (acc, item) => ({
      calls: acc.calls + item.calls,
      success: acc.success + item.success,
      errors: acc.errors + item.errors,
      timeouts: acc.timeouts + item.timeouts,
    }),
    { calls: 0, success: 0, errors: 0, timeouts: 0 },
  );
  return {
    totals: {
      ...totals,
      inFlight: Array.from(inFlight.values()).reduce((a, b) => a + b, 0),
      queued: Array.from(categoryGates.values()).reduce((a, gate) => a + gate.depth(), globalGate.depth()),
    },
    byTool: Object.fromEntries(
      Array.from(counters, ([name, item]) => [
        name,
        {
          calls: item.calls,
          success: item.success,
          errors: item.errors,
          timeouts: item.timeouts,
          // Lifetime average, kept for continuity — and next to the percentiles on purpose: the average
          // answers "what does this cost in aggregate", p50 answers "what does a normal call feel like",
          // p99 answers "what does the worst caller get". One number cannot do all three.
          averageDurationMs: item.calls ? Math.round(item.totalDurationMs / item.calls) : 0,
          maxDurationMs: item.maxDurationMs,
          p50Ms: percentile(durationSamples.get(name), 50),
          p95Ms: percentile(durationSamples.get(name), 95),
          p99Ms: percentile(durationSamples.get(name), 99),
          samples: durationSamples.get(name)?.length ?? 0,
          lastStatus: item.lastStatus,
          ...(item.lastRunAt ? { lastRunAt: item.lastRunAt } : {}),
        },
      ]),
    ),
    inFlightByCategory: Object.fromEntries(inFlight),
    queueByCategory: Object.fromEntries(
      Array.from(categoryGates, ([category, gate]): [string, number] => [category, gate.depth()]).filter(
        ([, depth]) => depth > 0,
      ),
    ),
    slowest: Array.from(durationSamples, ([name, samples]) => ({
      tool: name,
      p95Ms: percentile(samples, 95) ?? 0,
      samples: samples.length,
      calls: counters.get(name)?.calls ?? 0,
    }))
      .filter((entry) => entry.samples >= 3)
      .sort((a, b) => b.p95Ms - a.p95Ms)
      .slice(0, 5),
  };
}
