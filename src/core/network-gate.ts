import { boundedEnv } from './bounded-env.js';

interface Waiter {
  resolve: (release: () => void) => void;
}
class Semaphore {
  private active = 0;
  private readonly queue: Waiter[] = [];
  constructor(private readonly capacity: number) {}
  acquire(): Promise<() => void> {
    return new Promise((resolve) => {
      if (this.active < this.capacity) {
        this.active++;
        resolve(this.releaseFactory());
      } else this.queue.push({ resolve });
    });
  }
  /** True when nobody holds a permit and nobody is waiting — safe to discard the gate. */
  idle(): boolean {
    return this.active === 0 && this.queue.length === 0;
  }
  private releaseFactory(): () => void {
    let done = false;
    return () => {
      if (done) return;
      done = true;
      const next = this.queue.shift();
      if (next) next.resolve(this.releaseFactory());
      else this.active = Math.max(0, this.active - 1);
    };
  }
}

const totalGate = new Semaphore(boundedEnv('PRO_FETCH_MAX_NETWORK_CONCURRENCY', 64, 1, 4096));
const hostGates = new Map<string, Semaphore>();
const activeHosts = new Map<string, number>();
function hostGate(host: string): Semaphore {
  let gate = hostGates.get(host);
  if (!gate) {
    gate = new Semaphore(boundedEnv('PRO_FETCH_MAX_PER_HOST_CONCURRENCY', 8, 1, 512));
    hostGates.set(host, gate);
  }
  return gate;
}

/**
 * Applies a process-wide and per-host limit to every network hop, including redirects.
 *
 * ## What the permit actually covers
 *
 * The operation resolves when the response **headers** arrive, so the permit is held for DNS, connect,
 * TLS and the header exchange — and released before the body is read. A caller who then streams a
 * 400 MB file holds no permit while doing it. A red-team pass named this on 2026-11-26 ("the slot is
 * released at headers, so the number of streaming bodies is unbounded"), and the finding is correct: this
 * gate bounds how many requests are *being made*, not how many responses are *being read*.
 *
 * It is left that way deliberately, for two reasons. Holding a permit until a body ends requires either
 * replacing the `Response` object — which loses `url`, `redirected` and `type`, all three of which the
 * redirect follower reads — or an undici response interceptor on every pooled `Agent`; and a permit that
 * a slow or hostile caller holds for the length of a download is a queue the caller controls, which is
 * the difference between a limit and a denial of service. The exposure that matters, bytes per stream, is
 * bounded per call site instead — `downloadToFile` carries a 512 MB default (`http-client.ts:699`),
 * `pro_fetch_stream_fetch` passes `maxBytes` (default 2048, `stream_fetch.ts:28`). The answer text is
 * NOT uniformly capped: `MAX_JSON_CHARS` (30 000) shrinks `jsonBlock` payloads only, while `result()`
 * returns what the handler built — measured at **59 008 characters** from a single
 * `pro_fetch_readability_extract` call on 2026-11-28. Writing "30 000 characters, every tool" here would
 * be the kind of claim this file exists to avoid; the uniform ceiling is a separate change with its own
 * measurement and marker.
 *
 * Stated as a number rather than as a claim: nothing in this file limits how many response bodies may be
 * open at once, and nothing in this repository has measured what that costs. If it is ever bounded, the
 * bound belongs here and the measurement belongs with it.
 */
export async function withNetworkConcurrency<T>(hostname: string, operation: () => Promise<T>): Promise<T> {
  const host = hostname.toLowerCase();
  const releaseHost = await hostGate(host).acquire();
  let releaseTotal: (() => void) | undefined;
  try {
    releaseTotal = await totalGate.acquire();
    activeHosts.set(host, (activeHosts.get(host) ?? 0) + 1);
    return await operation();
  } finally {
    const count = Math.max(0, (activeHosts.get(host) ?? 1) - 1);
    if (count) activeHosts.set(host, count);
    else activeHosts.delete(host);
    releaseTotal?.();
    releaseHost();
    // Drop the gate once no request for this host is in flight or queued, so a long-lived process
    // touching many distinct hosts does not accumulate one Semaphore per host forever. The next
    // request recreates it. releaseHost may have synchronously passed a permit to a queued waiter,
    // which keeps the gate non-idle, so the idle() check is what makes deleting safe here.
    const gate = hostGates.get(host);
    if (gate && gate.idle()) hostGates.delete(host);
  }
}

export function networkConcurrencyStats(): { activeTotal: number; activeByHost: Record<string, number> } {
  return {
    activeTotal: Object.values(Object.fromEntries(activeHosts)).reduce((sum, count) => sum + count, 0),
    activeByHost: Object.fromEntries(activeHosts),
  };
}
