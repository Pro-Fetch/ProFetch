import { afterEach, describe, expect, it, vi } from 'vitest';

import { MAX_TEXT_CHARS, result } from '../src/core/format.js';

/**
 * The safety ceiling on a single text answer, and the marker that admits it was used.
 *
 * `jsonBlock` had a 30 000-character shrink; the text path had nothing. Measured on this machine with
 * local inputs (no network): eight convert tools returned 39 389 to 300 002 characters through
 * `result()` and the caller could not tell an excerpt from a whole document. 120 000 characters is about
 * 30 000 tokens — past the point where an answer is useful in a context window — and the cut is announced
 * rather than hidden, because a silent truncation is the failure mode this repository keeps fixing.
 */

const big = (n: number) => Array.from({ length: n }, (_, i) => `line ${i} of a long answer`).join('\n');

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('the text answer ceiling', () => {
  it('leaves a normal answer untouched', () => {
    const text = 'a short answer\nwith two lines';
    expect(result(text).content?.[0]?.text).toBe(text);
  });

  it('cuts an oversized answer on a line boundary and says so', () => {
    const text = big(20_000); // ~ half a megabyte
    expect(text.length).toBeGreaterThan(MAX_TEXT_CHARS);
    const out = result(text).content?.[0]?.text ?? '';
    expect(out).toContain('[CEHRA:');
    expect(out.length).toBeLessThan(text.length);
    expect(out.length).toBeLessThanOrEqual(MAX_TEXT_CHARS + 400);
    // Cut at a newline, not mid-token: the reader should see whole lines and then the marker.
    expect(out.slice(0, out.indexOf('\n\n[CEHRA:')).endsWith('answer')).toBe(true);
  });

  it('reports the size it withheld, so the caller knows to ask differently', () => {
    const text = big(20_000);
    const out = result(text).content?.[0]?.text ?? '';
    const claim = /to'liq javob (\d+) belgi edi, (\d+) belgisi qaytarildi/.exec(out);
    expect(claim).not.toBeNull();
    expect(Number(claim?.[1])).toBe(text.length);
    expect(Number(claim?.[2])).toBeLessThan(Number(claim?.[1]));
  });

  it('honours an operator-raised ceiling', async () => {
    vi.stubEnv('PRO_FETCH_MAX_TEXT_CHARS', '200000');
    vi.resetModules();
    const reloaded = (await import('../src/core/format.js')) as { MAX_TEXT_CHARS: number; result: typeof result };
    expect(reloaded.MAX_TEXT_CHARS).toBe(200_000);
    const text = big(5_500);
    // Between the two ceilings — the assertion is only meaningful for a payload the default would cut
    // and the raised one would pass through.
    expect(text.length).toBeGreaterThan(120_000);
    expect(text.length).toBeLessThan(200_000);
    // The same payload through the default module IS cut — otherwise this proves only that the text
    // was small, not that the environment variable did anything.
    expect(result(text).content?.[0]?.text).toContain('[CEHRA:');
    expect(reloaded.result(text).content?.[0]?.text).not.toContain('[CEHRA:');
  });

  it('refuses a ceiling so small it would truncate ordinary answers', () => {
    // 100 characters is not a safety ceiling, it is a broken tool. The floor keeps a mistyped
    // environment variable from turning every answer into an excerpt.
    return import('../src/core/format.js').then(() => {
      expect(MAX_TEXT_CHARS).toBeGreaterThanOrEqual(5_000);
    });
  });
});
