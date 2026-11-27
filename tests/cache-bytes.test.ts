import { beforeEach, describe, expect, it, vi } from 'vitest';

import { cache } from '../src/core/cache.js';

/**
 * The store used to have one limit: a count of entries.
 *
 * Entries are not what costs memory here — the values are response bodies, and 5 000 of them is 5 000 ×
 * however big a page happened to be. A red-team pass noted the missing second factor on 2026-11-26. Two
 * numbers now bound it (a per-entry ceiling and a total one), and what matters for a test is that the
 * reported figure cannot drift from what is actually held: every path that removes an entry has to remove
 * its share of the character count too, or the ceiling silently stops meaning anything.
 */

beforeEach(() => {
  cache.clear();
});

describe('a cache entry has a size ceiling', () => {
  it('does not store a value larger than one entry may be', () => {
    const huge = 'x'.repeat(4_100_000);
    cache.put('http:huge', huge, 60_000);
    expect(cache.get('http:huge')).toBeUndefined();
    expect(cache.stats().chars).toBe(0);
  });

  it('keeps an entry that was cached before, when a new oversized one is refused', () => {
    cache.put('http:page', 'small body', 60_000);
    cache.put('http:page', 'y'.repeat(4_100_000), 60_000);
    // Refusing to cache the new value says nothing about the old one being wrong; dropping it would turn
    // a size limit into a cache invalidation.
    expect(cache.get('http:page')?.value).toBe('small body');
  });
});

describe('the whole store has a ceiling', () => {
  it('evicts oldest-first so the total stays inside the limit', () => {
    // 1 000 characters is the floor `tune` accepts, so the numbers are scaled to it rather than the
    // floor being lowered to make a test shorter to read.
    cache.tune({ maxChars: 1000 });
    cache.put('a', 'x'.repeat(400), 60_000);
    cache.put('b', 'x'.repeat(400), 60_000);
    expect(cache.stats().chars).toBe(800);
    cache.put('c', 'x'.repeat(400), 60_000);
    const stats = cache.stats();
    expect(stats.chars).toBeLessThanOrEqual(1000);
    // The point of oldest-first: the entry nobody touched recently is the one that goes.
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('c')?.value.length).toBe(400);
  });

  it('reports the same number the store holds, on every removal path', () => {
    cache.tune({ maxChars: 10_000, maxEntries: 100 });
    cache.put('one', 'aaa', 60_000);
    cache.put('two', 'bb', 60_000);
    cache.put('three', 'c', 60_000);
    expect(cache.stats().chars).toBe(6);

    cache.delete('two');
    expect(cache.stats().chars).toBe(4);

    // An expired entry is dropped lazily, on a read or a search — and that removal has to decrement the
    // counter too, or the ceiling leaks memory in proportion to how much of the cache went stale. The
    // clock is moved rather than waited for: `put` floors a TTL at 1 ms, which is not a thing a test
    // should be racing.
    vi.useFakeTimers();
    cache.put('gone', 'dddd', 5);
    const beforeExpiry = cache.stats().chars;
    vi.setSystemTime(Date.now() + 50);
    expect(cache.get('gone')).toBeUndefined();
    expect(cache.stats().chars).toBe(beforeExpiry - 4);
    vi.useRealTimers();

    cache.clear();
    expect(cache.stats().chars).toBe(0);
  });

  it('applies a lowered ceiling immediately, not on the next write', () => {
    cache.put('a', 'x'.repeat(800), 60_000);
    cache.put('b', 'x'.repeat(800), 60_000);
    expect(cache.stats().chars).toBe(1600);
    cache.tune({ maxChars: 1000 });
    expect(cache.stats().chars).toBeLessThanOrEqual(1000);
    expect(cache.stats().size).toBeLessThan(2);
  });
});
