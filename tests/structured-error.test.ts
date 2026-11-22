import { describe, expect, it } from 'vitest';
import '../src/loader.js';
import { dispatch, errorCodeOf } from '../src/core/tool.js';

// Regression: pro_fetch_tool_execute (smart profil) ichki xatoni JSON matn qilib qaytaradi.
// Avval structuredContent.error.message obyekt bo'lib qolardi va outputSchema (message: string)
// bilan to'qnashib "Schema validation error" berardi (pro_gh_repo_info / pro_gh_repo_readme).
describe('structuredContent.error.message', () => {
  it('tool_execute orqali chaqirilgan xatoda message doim string', async () => {
    for (const name of ['pro_gh_repo_info', 'pro_gh_repo_readme']) {
      // owner/repo yo'q => tarmoqqa chiqmasdan xato qaytadi
      const res: any = await dispatch('pro_fetch_tool_execute', { tool_name: name, arguments: {} });
      expect(res.isError, name).toBe(true);
      expect(res.structuredContent.ok, name).toBe(false);
      expect(typeof res.structuredContent.error.message, name).toBe('string');
      expect(res.structuredContent.error.message.length, name).toBeGreaterThan(0);
    }
  });
});

// `code` had the same bug `message` had, and it was found the hard way: asking pro_fetch_download_file
// for a GitHub release asset came back as `MCP error -32602: Structured content does not match the tool's
// output schema: data/error/code must be string`. Reproduced against this source tree, the same call
// reports `AbortError` with `code = 20` — Node's DOMException number for an abort. So two things are
// pinned here: the field must be a string, and a numeric code must not be turned into a meaningless one.
describe('structuredContent.error.code', () => {
  it('keeps a non-empty string code and trims it', () => {
    expect(errorCodeOf(Object.assign(new Error('x'), { code: ' ECONNRESET ' }))).toBe('ECONNRESET');
    expect(errorCodeOf({ code: 'ENOTFOUND', name: 'Error' })).toBe('ENOTFOUND');
  });

  it('prefers the error name over a numeric code, because "20" explains nothing', () => {
    const abort = Object.assign(new Error('This operation was aborted'), { name: 'AbortError', code: 20 });
    expect(errorCodeOf(abort)).toBe('AbortError');
    const policy = Object.assign(new Error('ruxsat yo‘q'), { name: 'PolicyError' });
    expect(errorCodeOf(policy)).toBe('POLICY_BLOCKED');
  });

  it('still stringifies a number when nothing better exists', () => {
    expect(errorCodeOf({ code: 404, name: 'Error' })).toBe('404');
    expect(errorCodeOf({ code: -2, name: 'Error' })).toBe('-2');
  });

  it('returns nothing for values that are not a code, so the caller can fall back', () => {
    expect(errorCodeOf(undefined)).toBe('');
    expect(errorCodeOf(null)).toBe('');
    expect(errorCodeOf(new Error('oddiy xato'))).toBe('');
    expect(errorCodeOf('ENOENT as a bare string')).toBe('');
    expect(errorCodeOf({ code: '', name: 'Error' })).toBe('');
    expect(errorCodeOf({ code: Number.NaN, name: 'Error' })).toBe('');
  });

  it('never hands a client a non-string code, even when the thrown error had none', async () => {
    const res: any = await dispatch('pro_fetch_download_file', { url: 'this is not a url' });
    expect(res.isError).toBe(true);
    expect(typeof res.structuredContent.error.code).toBe('string');
    expect(res.structuredContent.error.code.length).toBeGreaterThan(0);
    // The metadata block carries the same field and must not disagree with the envelope.
    expect(res.structuredContent.metadata.errorCode).toBe(res.structuredContent.error.code);
  });
});
