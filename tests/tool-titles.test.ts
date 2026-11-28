import { describe, expect, it } from 'vitest';

import '../src/loader.js';
import { allTools } from '../src/core/tool.js';
import { humanTitle } from '../src/core/tool-classification.js';

/**
 * `annotations.title` is the name a client shows a person, and this registry had none.
 *
 * Measured before: 0 of 771 tools carried a human-readable title — the derived annotations set the
 * machine name (`pro_fetch_css_select`), and tools that wrote their own hints wrote no title at all. A
 * marketplace or client listing therefore showed identifiers, which is the part of "discoverable" that
 * costs nothing to fix and everything to skip.
 *
 * The titles are cut from the description each tool already carries, so nothing is invented: 771 lines
 * of human text already reviewed becomes 771 display names, and if a description says something the tool
 * does not do, the same review that covers the description covers the title.
 */

const tools = allTools() as Array<{ name: string; description: string; annotations?: { title?: string } }>;

describe('every tool is nameable by a person', () => {
  it('has a title that is not the machine name', () => {
    const offenders = tools.filter((t) => !t.annotations?.title || t.annotations.title === t.name);
    expect(offenders.map((t) => t.name).slice(0, 10)).toEqual([]);
    expect(offenders.length).toBe(0);
  });

  it('keeps titles short enough to render in a list', () => {
    const long = tools
      .filter((t) => (t.annotations?.title ?? '').length > 60)
      .map((t) => `${t.name}: ${t.annotations?.title}`);
    expect(long).toEqual([]);
  });

  it('is not a bare identifier', () => {
    // Titles that legitimately mention an environment variable (`requires GITHUB_TOKEN`) are fine; a
    // title that is nothing but a snake_case token is the machine name wearing a hat — which is what
    // four storage tools produced until the clause with an underscore in it stopped winning.
    const bad = tools
      .filter((t) => /^[a-z0-9_]+$/.test(t.annotations?.title ?? ''))
      .map((t) => `${t.name}: ${t.annotations?.title}`);
    expect(bad).toEqual([]);
  });

  it('is not vacuous — the registry really is this big', () => {
    expect(tools.length).toBeGreaterThanOrEqual(771);
  });
});

describe('humanTitle', () => {
  it('takes the first clause and capitalises it', () => {
    expect(humanTitle('converts xml — from a url — into json, and lists parser errors', 'pro_x')).toBe(
      'Converts xml — from a url — into json',
    );
  });

  it('falls back to a readable form of the name when there is no description', () => {
    expect(humanTitle(undefined, 'pro_fetch_css_select')).toBe('Fetch css select');
  });

  it('cuts at a word boundary instead of mid-word at sixty characters', () => {
    const title = humanTitle('lists ' + 'x'.repeat(80) + ' trailing words that nobody asked for', 'pro_x');
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title.endsWith(' ')).toBe(false);
  });
});
