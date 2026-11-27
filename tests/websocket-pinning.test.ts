import { createServer } from 'node:http';
import { afterAll, describe, expect, it } from 'vitest';
import WebSocket, { WebSocketServer } from 'ws';

import { pinnedLookup } from '../src/core/ssrf-guard.js';
import { frameBudget } from '../src/tools/http/websocket_listen.js';
import { redactUrlsInText } from '../src/core/tool.js';
import { callTool } from '../src/router.js';

/**
 * The two defects a red-team pass reported on the WebSocket tool, 2026-11-26.
 *
 * Both were in the same three lines: the address handed to the guard was rebuilt from `URL.host`, which
 * silently drops userinfo, and the address handed to `new WebSocket()` was the caller's original string.
 * So a credential travelled to the model in the result header, and the guard's answer described a
 * different host than the one the socket connected to — a DNS rebinding window, reproduced locally with a
 * fake resolver, in which a "public" check was followed by a connection to 127.0.0.1.
 *
 * The pinning test below is the honest version of that proof: the hostname does not exist in DNS, so a
 * socket that receives a message can only have been connected by the injected resolver.
 */

const openServers: Array<{ close: () => void; port: number }> = [];

afterAll(() => {
  for (const server of openServers) server.close();
});

const textOf = (result: { content?: Array<{ type: string; text?: string }> }) =>
  (result.content ?? []).map((item) => item.text ?? '').join('\n');

describe('websocket ssrf pinning', () => {
  it('refuses credentials in the URL instead of connecting with them and printing them', async () => {
    const res = await callTool('pro_fetch_websocket_listen', {
      url: 'ws://audit-user:audit-password@pin-probe.invalid.test:9/stream',
      timeout_ms: 270,
    });
    const text = textOf(res);
    expect(res.isError).toBe(true);
    expect(text).toContain('username/password');
    // The point of the check: the secret must not be reachable in the tool's own output.
    expect(text).not.toContain('audit-password');
    expect(text).not.toContain('audit-user');
  });

  it('refuses the cloud metadata address through the ws scheme, not only the http one', async () => {
    const res = await callTool('pro_fetch_websocket_listen', {
      url: 'ws://169.254.169.254/latest/meta-data/',
      timeout_ms: 270,
    });
    expect(res.isError).toBe(true);
    expect(textOf(res)).toContain('SSRF');
  });

  it('refuses a name that means this machine', async () => {
    const res = await callTool('pro_fetch_websocket_listen', {
      url: 'ws://localhost:9/socket',
      timeout_ms: 270,
    });
    expect(res.isError).toBe(true);
    expect(textOf(res)).toContain('bloklandi');
  });

  it('answers a resolver call only from the addresses it was given', () => {
    const lookup = pinnedLookup([
      { address: '93.184.216.34', family: 4 },
      { address: '2606:2800:220:1:248:1893:25c8:1946', family: 6 },
    ]);

    const asked = (options: { family?: number; all?: boolean }) =>
      new Promise<unknown>((resolve, reject) => {
        lookup('anything.example', options, (error, address) => {
          if (error) reject(error);
          else resolve(address);
        });
      });

    return Promise.all([
      expect(asked({ all: true })).resolves.toEqual([
        { address: '93.184.216.34', family: 4 },
        { address: '2606:2800:220:1:248:1893:25c8:1946', family: 6 },
      ]),
      expect(asked({ family: 4 })).resolves.toBe('93.184.216.34'),
      expect(asked({ family: 6 })).resolves.toBe('2606:2800:220:1:248:1893:25c8:1946'),
      // A family nobody approved still cannot invent an address — it gets one from the list.
      expect(asked({ family: 4, all: true })).resolves.toEqual([{ address: '93.184.216.34', family: 4 }]),
    ]);
  });

  it('connects to a hostname that does not exist in DNS, because the pin decided the address', async () => {
    const server = createServer();
    const wss = new WebSocketServer({ server });
    wss.on('connection', (socket) => socket.send('from-pinned-loopback'));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;
    openServers.push({ port, close: () => void (wss.close(), server.close()) });

    const target = `ws://pin-probe.invalid.test:${port}/stream`;

    // Control: without a resolver of its own the client cannot find this host at all. Which name-error a
    // machine reports is a property of its resolver (ENOTFOUND, or EAI_AGAIN when the server is deaf), so
    // the assertion is about resolution failing, not about the code of the day.
    const unpinned = await new Promise<string>((resolve) => {
      const probe = new WebSocket(target);
      probe.on('message', () => resolve('MESSAGE'));
      probe.on('error', (error: NodeJS.ErrnoException) => resolve('ERROR:' + error.code));
    });
    expect(['ERROR:ENOTFOUND', 'ERROR:EAI_AGAIN']).toContain(unpinned);

    // With the pin, the same address is reachable — and `pinned.invalid.test` is not in any zone.
    const pinned = await new Promise<string>((resolve) => {
      const probe = new WebSocket(target, { lookup: pinnedLookup([{ address: '127.0.0.1', family: 4 }]) });
      const timer = setTimeout(() => resolve('TIMEOUT'), 8000);
      probe.on('message', (data) => {
        clearTimeout(timer);
        resolve('MESSAGE:' + String(data));
      });
      probe.on('error', (error: NodeJS.ErrnoException) => {
        clearTimeout(timer);
        resolve('ERROR:' + error.code);
      });
    });
    expect(pinned).toBe('MESSAGE:from-pinned-loopback');
  });
});

describe('the capture stops at its own character ceiling', () => {
  it('keeps the part of a frame that fits and reports the stream as full', () => {
    const budget = frameBudget(10);
    expect(budget.accept('abcd')).toEqual({ keep: 'abcd', full: false });
    // Six characters are left and eleven arrive: the tool keeps the six and stops, rather than holding a
    // frame it cannot bound or dropping the part it could have shown.
    expect(budget.accept('abcdefghijk')).toEqual({ keep: 'abcdef', full: true });
    expect(budget.used()).toBe(10);
    expect(budget.accept('x')).toEqual({ keep: '', full: true });
  });

  it('counts nothing once the budget is spent', () => {
    const budget = frameBudget(3);
    budget.accept('abc');
    expect(budget.accept('def')).toEqual({ keep: '', full: true });
    expect(budget.used()).toBe(3);
  });
});

describe('url redaction covers the ws schemes', () => {
  it('masks userinfo and a secret query value in a websocket address', () => {
    const redacted = redactUrlsInText(
      'wss://user:secret@stream.example/h/a-very-long-opaque-segment?token=abc123&q=hello',
    );
    expect(redacted).toContain('wss://[REDACTED]@stream.example');
    expect(redacted).toContain('token=[REDACTED]');
    expect(redacted).not.toContain('abc123');
    expect(redacted).not.toContain('secret');
    // An ordinary parameter survives; the redaction is a credential filter, not a URL stripper.
    expect(redacted).toContain('q=hello');
  });
});
