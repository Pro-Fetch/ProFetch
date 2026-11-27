import { assertWritable } from './read-only-guard.js';

interface CacheEntry {
  value: string;
  createdAt: number;
  expiresAt: number;
  meta?: Record<string, unknown>;
}

const store = new Map<string, CacheEntry>();
const stats = { hits: 0, misses: 0 };
let maxEntries = 5000;
let defaultTtl = 3_600_000;

/**
 * The ceiling that was missing: bytes, not entries.
 *
 * `maxEntries` counts keys, and a cached page is not a fixed-size thing — the values here are response
 * bodies, so 5000 entries is 5000 × (whatever the largest page turned out to be). A red-team pass noted
 * 2026-11-26 that nothing bounded the second factor. Two numbers do now: one entry may not exceed
 * `MAX_ENTRY_CHARS` (a document that large is not worth holding for a reuse that may never come), and the
 * whole store may not exceed `maxChars`.
 *
 * These are chosen, not measured — there is no profiling behind 64 million characters, and pretending
 * otherwise would be the same kind of claim the missing ceiling was. What is measured is what
 * `cache.stats()` reports, so a deployment can see whether the number it picked is the right one.
 */
const MAX_ENTRY_CHARS = 4_000_000;
let maxChars = 64_000_000;
let storedChars = 0;

/** Remove one entry and its share of the character budget, so the two cannot drift apart. */
function drop(key: string): boolean {
  const entry = store.get(key);
  if (!entry) return false;
  storedChars = Math.max(0, storedChars - entry.value.length);
  return store.delete(key);
}

/** Evict oldest-first until `incoming` characters fit alongside what is already stored. */
function makeRoom(incoming: number): void {
  while (store.size >= maxEntries || storedChars + incoming > maxChars) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    drop(oldest);
  }
}

function touch(key: string, entry: CacheEntry): void {
  store.delete(key);
  store.set(key, entry);
}

export const cache = {
  get(key: string): { value: string; createdAt: number; meta?: Record<string, unknown> } | undefined {
    const entry = store.get(key);
    if (!entry) {
      stats.misses++;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      drop(key);
      stats.misses++;
      return undefined;
    }
    stats.hits++;
    touch(key, entry);
    return { value: entry.value, createdAt: entry.createdAt, meta: entry.meta };
  },

  /** Returns even expired values for HTTP conditional requests using ETag/Last-Modified. */
  getStale(
    key: string,
  ): { value: string; createdAt: number; expiresAt: number; meta?: Record<string, unknown> } | undefined {
    const entry = store.get(key);
    if (!entry) {
      stats.misses++;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) stats.misses++;
    else stats.hits++;
    touch(key, entry);
    return { value: entry.value, createdAt: entry.createdAt, expiresAt: entry.expiresAt, meta: entry.meta };
  },

  put(key: string, value: string, ttlMs?: number, meta?: Record<string, unknown>): void {
    // Every write is refused in read-only mode, whoever asked. 149 of 652 tools reach this method while
    // being classified read-only by name, so a check at the tool boundary was never going to hold.
    assertWritable('cache yozuvi');
    // An oversized value is not cached rather than truncated: a caller who later asks for it gets a miss
    // and fetches again, which is correct, whereas a truncated body served from cache would be a silent
    // corruption of whatever the tool was asked to read. Whatever was cached before stays cached — this
    // write says nothing about whether that entry is still valid.
    if (value.length > MAX_ENTRY_CHARS) return;
    if (store.has(key)) drop(key);
    makeRoom(value.length);
    store.set(key, { value, createdAt: Date.now(), expiresAt: Date.now() + Math.max(1, ttlMs ?? defaultTtl), meta });
    storedChars += value.length;
  },

  search(needle: string): Array<{ key: string; value: string }> {
    const out: Array<{ key: string; value: string }> = [];
    for (const [key, entry] of store) {
      if (Date.now() > entry.expiresAt) {
        drop(key);
        continue;
      }
      if (entry.value.includes(needle)) out.push({ key, value: entry.value });
      if (out.length >= 50) break;
    }
    return out;
  },

  keys(prefix: string): string[] {
    return Array.from(store.keys()).filter((key) => key.startsWith(prefix));
  },

  delete(pattern: string): number {
    assertWritable('cache o chirish');
    // Exact keys only. `delete` is called with full keys three times (robots-policy invalidation,
    // crawl state, session revoke), but `includes` made any key containing the target a casualty:
    // revoking session `sess1` also recorded `auth:session:xsess11` as revoked. Revocation is the
    // one case where over-matching is a security behaviour, not just data loss.
    let deleted = 0;
    for (const key of Array.from(store.keys())) {
      if (key === pattern) {
        drop(key);
        deleted++;
      }
    }
    return deleted;
  },

  clear(): void {
    assertWritable('cache tozalanishi');
    store.clear();
    storedChars = 0;
  },

  stats(): { size: number; hits: number; misses: number; chars: number; maxEntries: number; maxChars: number } {
    return { size: store.size, hits: stats.hits, misses: stats.misses, chars: storedChars, maxEntries, maxChars };
  },

  tune(opts: { defaultTtlMs?: number; maxEntries?: number; maxChars?: number }): void {
    // Tuning changes what every future write does, so it is a write even though it stores nothing.
    assertWritable('cache sozlamalari');
    if (opts.defaultTtlMs !== undefined && Number.isFinite(opts.defaultTtlMs))
      defaultTtl = Math.max(1, Math.min(Math.floor(opts.defaultTtlMs), 7 * 24 * 60 * 60_000));
    if (opts.maxEntries !== undefined && Number.isFinite(opts.maxEntries))
      maxEntries = Math.max(10, Math.min(Math.floor(opts.maxEntries), 100_000));
    // The floor is 1 000 characters: below that no ordinary page fits, so a mistuned number would not
    // shrink the cache so much as switch it off — with every read missing and nothing saying why.
    if (opts.maxChars !== undefined && Number.isFinite(opts.maxChars))
      maxChars = Math.max(1_000, Math.min(Math.floor(opts.maxChars), 2_000_000_000));
    // Lowering a ceiling has to take effect now, not on the next write — otherwise the limit the caller
    // just set is one the store is already past, and nothing says so. Trimmed here rather than through
    // `makeRoom`, which reserves space for a write that is not coming: the difference is one entry.
    while (store.size > maxEntries || storedChars > maxChars) {
      const oldest = store.keys().next().value;
      if (oldest === undefined) break;
      drop(oldest);
    }
  },
};
