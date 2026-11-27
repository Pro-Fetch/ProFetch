import { describe, expect, it } from 'vitest';

import { RequiredArgumentError, assertRequiredPresent } from '../src/core/required-arguments.js';
import '../src/loader.js';
import { allTools } from '../src/core/tool.js';

/**
 * What one `anyOf` branch demands.
 *
 * `required` inside a branch is a conjunction; only the `anyOf` around it is a choice. The gate had
 * `.some()` where JSON-Schema says `.every()`, so `pro_repo_audit({ owner: 'x' })` — half a repository
 * address, no `repository`, no `repo` — was accepted. Measured on the live registry: 771 tools, 120
 * declaring `anyOf`, 5 with a branch that names more than one key. A red-team pass reported it as a
 * validation bug on 2026-11-26; it is one, and it is also the kind of bug that makes a published schema
 * a decoration.
 */

const tool = (inputSchema: Record<string, unknown>) => ({ name: 'synthetic', inputSchema }) as never;
const gate = (schema: Record<string, unknown>, input: Record<string, unknown>) =>
  assertRequiredPresent(tool(schema), input);

describe('an anyOf branch is satisfied as a whole', () => {
  it('refuses half of a branch that names two keys', () => {
    const schema = { anyOf: [{ required: ['a'] }, { required: ['b', 'c'] }] };
    expect(() => gate(schema, { b: 'only one of the pair' })).toThrow(RequiredArgumentError);
    expect(() => gate(schema, { b: 'x', c: 'y' })).not.toThrow();
    expect(() => gate(schema, { a: 'the other branch, complete' })).not.toThrow();
  });

  it('names the branch as a group, so the caller sees which pair is missing', () => {
    const schema = { anyOf: [{ required: ['repository'] }, { required: ['owner', 'repo'] }] };
    let message = '';
    try {
      gate(schema, { owner: 'Pro-Fetch' });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('(owner va repo)');
    expect(message).toContain('repository');
  });

  it('still treats a blank value as absent inside a branch', () => {
    const schema = { anyOf: [{ required: ['owner', 'repo'] }] };
    expect(() => gate(schema, { owner: '   ', repo: 'ProFetch' })).toThrow(RequiredArgumentError);
  });

  it('does not let an empty branch rescue a call', () => {
    // `.every` on a zero-key list is true, which would quietly turn `anyOf: [{required: []}]` into
    // "anything goes". A branch that declares nothing is not a satisfied requirement.
    expect(() => gate({ anyOf: [{ required: [] }] }, {})).toThrow(RequiredArgumentError);
  });

  it('keeps enforcing `required` alongside the branch', () => {
    const schema = { required: ['url'], anyOf: [{ required: ['query'] }, { required: ['filter'] }] };
    expect(() => gate(schema, { query: 'x' })).toThrow(RequiredArgumentError);
    expect(() => gate(schema, { url: 'https://example.com', filter: 'x' })).not.toThrow();
  });
});

describe('the registry itself', () => {
  const withAnyOf = allTools().filter(
    (entry) => Array.isArray(entry.inputSchema.anyOf) && (entry.inputSchema.anyOf as unknown[]).length > 0,
  );

  it('has the shape this test is about, measured rather than remembered', () => {
    const multiKey = withAnyOf.filter((entry) =>
      (entry.inputSchema.anyOf as Array<{ required?: string[] }>).some(
        (branch) => Array.isArray(branch?.required) && branch.required.length > 1,
      ),
    );
    // Five tools were counted on 2026-11-26; the number is allowed to grow, never to vanish — a sweep
    // over an empty list would prove nothing.
    expect(multiKey.length).toBeGreaterThanOrEqual(5);
    expect(multiKey.map((entry) => entry.name).sort()).toEqual(
      expect.arrayContaining([
        'pro_color_contrast',
        'pro_pdf_remove_pages',
        'pro_pdf_reorder',
        'pro_pdf_watermark',
        'pro_repo_audit',
      ]),
    );
  });

  it('accepts a call that completes the first branch of every anyOf tool', () => {
    // The stricter rule must not reject a call JSON-Schema accepts. For each tool, hand it the whole
    // first branch and require that the branch gate is silent about it. A tool may still report its own
    // always-`required` keys as missing — that is the other half of the contract and a different
    // sentence, so it is not an offender here.
    const offenders: string[] = [];
    for (const entry of withAnyOf) {
      const branches = entry.inputSchema.anyOf as Array<{ required?: string[] }>;
      const names = (branches.find((branch) => (branch?.required ?? []).length > 0)?.required ?? []) as string[];
      if (!names.length) continue;
      const input: Record<string, unknown> = Object.fromEntries(names.map((key) => [key, 'branch-value']));
      try {
        assertRequiredPresent(entry, input);
      } catch (error) {
        if (error instanceof RequiredArgumentError && error.message.includes('biri to‘liq kerak')) {
          offenders.push(`${entry.name}: ${error.message}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
