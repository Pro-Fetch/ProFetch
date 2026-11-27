import { fetchUrl, fetchBatch } from '../../core/fetcher.js';
import { fetchWithOptions, traceRedirects, downloadToFile } from '../../core/http-client.js';
import { result, md, jsonBlock, fail } from '../../core/format.js';
import { clipToTokens } from '../../core/chunker.js';
import { cacheDir } from '../github/_env.js';
import { resolveSafeWebSocketUrl, pinnedLookup, type SafeUrlResolution } from '../../core/ssrf-guard.js';
import { redactUrlsInText } from '../../core/tool.js';
import path from 'node:path';

/**
 * pro_fetch_websocket_listen — Connect to a WebSocket and capture first N messages
 * Pack: http (REAL ✅) (pro-fetch)
 */
import { defineTool } from '../../core/tool.js';
import { view } from '../../core/input.js';

/**
 * How much of a stream this tool is willing to hold, counted in characters: 2 million, which is about
 * 2 MB of ASCII and what the tool would hand to a model anyway. Counted in characters rather than bytes
 * because that is what the array holds — a `Buffer.byteLength` on every frame would be measuring a cost
 * this server does not pay.
 */
const MAX_WEBSOCKET_CHARS = 2_000_000;

/**
 * Counts what a capture has taken of the character budget and says when to stop.
 *
 * Extracted because the interesting part of a ceiling is its arithmetic — one frame may arrive with more
 * text than is left, and the tool must keep the remainder it can rather than the whole frame it cannot.
 * A helper a test can call is the only way to pin that without a public WebSocket that sends 2 MB on
 * command.
 */
export function frameBudget(maxChars: number): {
  used: () => number;
  accept: (text: string) => { keep: string; full: boolean };
} {
  let used = 0;
  return {
    used: () => used,
    accept: (text: string) => {
      const room = maxChars - used;
      if (room <= 0) return { keep: '', full: true };
      if (text.length > room) {
        used = maxChars;
        return { keep: text.slice(0, room), full: true };
      }
      used += text.length;
      return { keep: text, full: false };
    },
  };
}

export default defineTool({
  name: 'pro_fetch_websocket_listen',
  description: 'Connect to a WebSocket and capture first N messages',
  category: 'http',
  inputSchema: {
    type: 'object',
    properties: {
      url: { type: 'string', description: 'ws:// manzil' },
      max_messages: { type: 'number', description: 'Max xabar (default 10)' },
      timeout_ms: { type: 'number', description: 'Timeout ms (default 17000)' },
    },
    required: ['url'],
  },
  async handler(input) {
    const p = view(input);
    const target = typeof p.url === 'string' ? p.url.trim() : '';

    // `new WebSocket(...)` throws synchronously for a malformed address, and inside a `.then()`
    // callback that throw becomes an unhandled rejection — which terminates the process rather than
    // failing the call. Verified: calling this tool without a url killed the server and took all
    // 771 tools with it. Validating here means the native library is only ever handed an address it
    // can open.
    let parsed: URL;
    try {
      parsed = new URL(target);
    } catch {
      return fail('url talab qilinadi va to‘g‘ri bo‘lishi kerak (masalan wss://example.com/socket).');
    }
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
      return fail(`WebSocket uchun ws:// yoki wss:// kerak, berilgan: ${parsed.protocol}`);
    }

    // The same SSRF guard every other http tool in this category uses.
    //
    // Measured before: this file did not import the guard at all, so it opened a socket to whatever
    // host the caller named. `http://127.0.0.1:PORT/internal` was refused by the HTTP tool and
    // accepted here, and so was `ws://169.254.169.254:80/latest/meta-data/` — the cloud metadata
    // address — which came back as a *successful* result.
    //
    // The guard is given the ws URL itself rather than an http spelling of it, and that difference is
    // the point: the rewritten form was built from `parsed.host`, which by definition drops the
    // username and password, so `ws://audit-user:audit-password@host/` reached the guard looking
    // credential-free and reached the model carrying the password in the result header. `resolveSafeUrl`
    // refuses userinfo for every scheme, so the address that is checked is the address that is used.
    let resolution: SafeUrlResolution;
    try {
      resolution = await resolveSafeWebSocketUrl(target);
    } catch (error) {
      return fail(error instanceof Error ? error.message : String(error));
    }

    // A hostile `timeout_ms` must not pin a socket open indefinitely, and `max_messages` must be a
    // count. `Number()` on the wrong type yields NaN, which every comparison below treats as false.
    const timeoutMs = Math.min(Math.max(Number(p.timeout_ms ?? 17000) || 17000, 270), 120_000);
    const maxMessages = Math.min(Math.max(Number(p.max_messages ?? 10) || 10, 1), 1000);

    return new Promise((resolve) => {
      const msgs: string[] = [];
      let done = false;
      let timer: NodeJS.Timeout | undefined;
      let socket: { close: () => void } | undefined;
      // Whether the connection succeeded or timed out. A timeout that resolves like a
      // success is indistinguishable from "the peer sent nothing" — measured: a server that accepted
      // the handshake and never sent a frame came back as `isError: false` with an empty body.
      let timedOut = false;
      // `max_messages` bounds how many frames are kept, which says nothing about how big one frame may
      // be: a peer that sends 10 messages of 200 MB each is 2 GB held in an array, and a hostile host can
      // choose both numbers. This ceiling is the tool's own, applied as the frames arrive.
      const budget = frameBudget(MAX_WEBSOCKET_CHARS);
      let capped = false;
      const finish = (timedOutFlag = false) => {
        if (done) return;
        done = true;
        timedOut = timedOutFlag;
        if (timer) clearTimeout(timer);
        try {
          socket?.close();
        } catch {
          /* yopilgan */
        }
        if (timedOut) {
          resolve(
            fail(
              'WebSocket vaqtida javob bermadi: ' +
                timeoutMs +
                ' ms ichida xabar kelmadi. Olingan xabarlar: ' +
                msgs.length,
            ),
          );
          return;
        }
        resolve(
          result(
            '# ' +
              redactUrlsInText(target) +
              ' — WebSocket\n\n' +
              msgs.map((m, i) => i + 1 + '. ' + m).join('\n') +
              // Silence about a truncated capture is the failure mode worth avoiding: a caller reading
              // five messages cannot tell "the stream had five" from "the limit was five".
              (capped ? '\n\n[CHECKLANDI: ' + MAX_WEBSOCKET_CHARS + ' belgi to‘ldi, oqim yopildi.]' : ''),
          ),
        );
      };

      import('ws')
        .then(({ default: WebSocket }) => {
          // Pinned: the socket is only ever given the addresses the guard already resolved and judged
          // public. A second lookup was the whole attack — the guard saw a public answer, `ws` asked
          // DNS again at connect time, and a hostile zone answered 127.0.0.1 (reproduced locally with a
          // fake resolver: the message came back from loopback after a "public" check).
          //
          // Measured on ws 8.22.0 / Node 24: the `lookup` option reaches the socket layer (it is called
          // once, with `{ hints: 0, all: true }`), the system resolver is never consulted, and the
          // connection opens to the pinned address for a hostname that does not exist in DNS at all.
          // Because the URL keeps its real hostname, `ws` still sets SNI and the certificate check from
          // it (`websocket.js:1100`), so pinning costs nothing in TLS verification.
          const ws = new WebSocket(target, { lookup: pinnedLookup(resolution.addresses) });
          socket = ws;
          ws.on('message', (data: unknown) => {
            const taken = budget.accept(String(data));
            if (taken.keep) msgs.push(taken.keep);
            if (taken.full) {
              capped = true;
              finish();
              return;
            }
            if (msgs.length >= maxMessages) finish();
          });
          ws.on('error', (e: Error) => {
            if (done) return;
            done = true;
            if (timer) clearTimeout(timer);
            resolve(fail('WebSocket xato: ' + e.message));
          });
          ws.on('close', () => finish());
          timer = setTimeout(() => finish(true), timeoutMs);
        })
        // Without this, a failure to load `ws` or to construct the socket rejects with nothing
        // listening, and the promise returned by `handler` never settles at all — the caller waits
        // forever and the rejection separately ends the process.
        .catch((error: unknown) => {
          if (done) return;
          done = true;
          if (timer) clearTimeout(timer);
          resolve(fail('WebSocket ulanmadi: ' + (error instanceof Error ? error.message : String(error))));
        });
    });
  },
});
