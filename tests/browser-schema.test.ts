import { describe, expect, it } from 'vitest';

import '../src/loader.js';
import { allTools } from '../src/core/tool.js';
import { callTool } from '../src/router.js';

/**
 * The published schema of the browser pack, held to what the code touches.
 *
 * Two failures lived here at once, and both were invisible from any single tool file:
 *
 *   - A category vocabulary injected keys every tool advertised and most branches never read — the red-team
 *     pass of 2026-11-26 counted 15 browser tools carrying 57 of them.
 *   - The keys a branch *did* read were sometimes declared nowhere (`browser_wait` takes `input.state`,
 *     `browser_extract_after_action` takes `input.attribute`), so with `additionalProperties: false` the
 *     tool could not be told what to do.
 *
 * And a third, which is why `required` is asserted here: a category-wide rule assigned `required: []` to
 * every browser tool except three, wiping the honest list nine tools had written for themselves. Measured
 * before the change: `pro_browser_browser_press_key` declared `['key']` and published `[]`, so a call
 * without `key` was answered with "Browser session 'default' yo'q" — a message about the wrong thing.
 */

const tool = (name: string) => {
  const found = allTools().find((candidate) => candidate.name === name);
  if (!found) throw new Error('tool not registered: ' + name);
  return found;
};
const keys = (name: string) => Object.keys(tool(name).inputSchema.properties ?? {}).sort();

const runBrowserToolNames = [
  'pro_browser_browser_open',
  'pro_browser_browser_close',
  'pro_browser_browser_click',
  'pro_browser_browser_type',
  'pro_browser_browser_form_fill',
  'pro_browser_browser_login_session',
  'pro_browser_browser_scroll',
  'pro_browser_browser_wait',
  'pro_browser_browser_extract_after_action',
  'pro_browser_browser_evaluate_js',
  'pro_browser_browser_console_log',
  'pro_browser_browser_network_log',
  'pro_browser_browser_device_emulate',
  'pro_browser_browser_screenshot',
  'pro_browser_browser_print_pdf',
];

describe('the browser schemas say what the branches read', () => {
  it('every tool served by runBrowserTool can be pointed at a session', () => {
    // `sessionId(input)` runs for all of them, and a tool that cannot accept `session_id` can only ever
    // reach the 'default' session — which is how a browser pack with a session argument became unusable
    // for anything but one tab group.
    for (const name of runBrowserToolNames) expect(keys(name), name).toContain('session_id');
  });

  it('only browser_open advertises a url, because only it navigates', () => {
    const advertising = runBrowserToolNames.filter((name) => keys(name).includes('url'));
    expect(advertising).toEqual(['pro_browser_browser_open']);
  });

  it('publishes the arguments that were read but never declared', () => {
    expect(keys('pro_browser_browser_wait')).toContain('state');
    expect(keys('pro_browser_browser_extract_after_action')).toContain('attribute');
    expect(keys('pro_browser_browser_type')).toEqual(
      expect.arrayContaining(['text', 'value', 'timeout_ms', 'selector']),
    );
    expect(keys('pro_browser_browser_open')).toContain('user_agent');
  });

  it('keeps `required` instead of clearing it for the rest of the pack', () => {
    expect(tool('pro_browser_browser_press_key').inputSchema.required).toEqual(['key']);
    expect(tool('pro_browser_browser_hover').inputSchema.required).toEqual(['selector']);
    expect(tool('pro_browser_browser_select').inputSchema.required).toEqual(['selector', 'value']);
    expect(tool('pro_browser_browser_open').inputSchema.required).toEqual(['url']);
    expect(tool('pro_browser_browser_click').inputSchema.required).toEqual(['selector']);
  });
});

describe('a missing browser argument is reported as a missing argument', () => {
  it('press_key names the argument rather than the absent session', async () => {
    const res = await callTool('pro_browser_browser_press_key', {});
    const text = (res.content ?? []).map((item) => item.text ?? '').join('\n');
    expect(res.isError).toBe(true);
    expect(text).toContain('key');
    expect(text).not.toContain("Browser session 'default'");
  });

  it('type without text says nothing was asked for', async () => {
    const res = await callTool('pro_browser_browser_type', { selector: '#search' });
    const text = (res.content ?? []).map((item) => item.text ?? '').join('\n');
    expect(res.isError).toBe(true);
    // Reaching the handler at all requires a session; whichever gate answers, an empty fill must not be
    // reported as a typed value.
    expect(text).not.toContain('Matn kiritildi');
  });
});
