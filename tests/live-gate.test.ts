/**
 * The gate that decides "the network failed" vs "the product failed".
 *
 * If this classification is wrong in the permissive direction, real defects get skipped and the
 * suite becomes theatre. So both directions are pinned: connectivity signatures skip, and every
 * answer a reachable host actually gave — 403, 500, an HTML body, bad credentials — stays a failure.
 */

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:https';
import { join as pathJoin } from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { describe, it, expect } from 'vitest';

import { hostReachable, isConnectivityFailure, skipIfUnreachable } from './helpers/liveGate.js';
import { skipBlockWithout } from './helpers/env-guard.js';

describe('isConnectivityFailure', () => {
  it('recognises a host that could not be reached', () => {
    for (const text of [
      'getaddrinfo ENOTFOUND example.com',
      'Error: connect ECONNREFUSED 127.0.0.1:9',
      'read ECONNRESET',
      'Test timed out in 60000ms',
      'fatal: unable to access: Could not resolve host: github.com',
      'LIVE_ENDPOINT_UNAVAILABLE: pro_opendata_rows ga Socrata 3 marta urunildi',
      'DNS host manziliga resolve bo‘lmadi: example.com',
    ])
      expect(isConnectivityFailure(text), text).toBe(true);
  });

  it('does not excuse an answer the server actually gave', () => {
    for (const text of [
      'GitHub 403: rate limit exceeded',
      'HTTP 500 Internal Server Error',
      'Wayback availability API JSON emas javob qaytardi, HTTP 200, content-type: text/html',
      'GitHub 401: Bad credentials',
      'portal_without_data_api: true',
    ])
      expect(isConnectivityFailure(text), text).toBe(false);
  });
});

describe('hostReachable', () => {
  it('is false for a name that cannot resolve', async () => {
    expect(await hostReachable('https://this-host-does-not-exist.invalid/')).toBe(false);
  });

  it('answers without throwing for a real host', async () => {
    expect(typeof (await hostReachable('https://example.com/'))).toBe('boolean');
  });
});

describe('skipIfUnreachable', () => {
  it('calls skip only for a connectivity answer', () => {
    let skipped = 0;
    expect(skipIfUnreachable(() => (skipped += 1), 'getaddrinfo ENOTFOUND api.github.com', 'github case')).toBe(true);
    expect(skipped).toBe(1);
    expect(skipIfUnreachable(() => (skipped += 1), 'GitHub 401: Bad credentials', 'auth case')).toBe(false);
    expect(skipped).toBe(1);
  });
});

/**
 * A certificate the runtime will not trust is an environment fact, the same as a host that will not
 * answer, and the gate used to know only the second one.
 *
 * The strings below are copied from measurements, not written from memory. 2026-11-27, this machine:
 * a local HTTPS server with a throwaway self-signed certificate produced
 * `TypeError: fetch failed` ← `Error: self-signed certificate; … [DEPTH_ZERO_SELF_SIGNED_CERT]`, and a
 * public host whose certificate is issued to another name produced
 * `Hostname/IP does not match certificate's altnames: … [ERR_TLS_CERT_ALTNAME_INVALID]`. The same day, a
 * host that took too long produced `ConnectTimeoutError: … [UND_ERR_CONNECT_TIMEOUT]`, which matched no
 * marker at all — the bug the last two cases pin.
 *
 * The red-team pass of 2026-11-26 reported the interception signature `UNABLE_TO_VERIFY_LEAF_SIGNATURE`
 * from a sandbox that terminates TLS; that one cannot be reproduced here, so it is listed as reported.
 */
describe('a certificate refusal is an environment failure, not a product failure', () => {
  it('recognises the untrusted-chain answers', () => {
    for (const text of [
      'TypeError: fetch failed Error: self-signed certificate; if the root CA is installed locally, try running Node.js with --use-system-ca [DEPTH_ZERO_SELF_SIGNED_CERT]',
      "TypeError: fetch failed Error: Hostname/IP does not match certificate's altnames: Host: wrong.host.badssl.com. is not in the cert's altnames: DNS:*.badssl.com [ERR_TLS_CERT_ALTNAME_INVALID]",
      'Error: unable to verify the first certificate [UNABLE_TO_VERIFY_LEAF_SIGNATURE]',
      'Error: certificate has expired [CERT_HAS_EXPIRED]',
    ])
      expect(isConnectivityFailure(text), text.slice(0, 60)).toBe(true);
  });

  it('recognises an undici connect timeout, which is not spelled ETIMEDOUT', () => {
    const text =
      'TypeError: fetch failed ConnectTimeoutError: Connect Timeout Error (attempted address: expired.badssl.com:443, timeout: 10000ms) [UND_ERR_CONNECT_TIMEOUT]';
    expect(isConnectivityFailure(text)).toBe(true);
  });

  it('does not excuse a TLS answer that came from the product', () => {
    // The suites that assert a handshake was refused report their own sentences; those must stay failures.
    expect(isConnectivityFailure('PRO_FETCH_ALLOW_INSECURE_TLS berilmadi, verification yoqiq')).toBe(false);
    expect(isConnectivityFailure('TLS pin mismatch: expected LEAF sha256=aa, got bb')).toBe(false);
  });

  it('says which kind of environment failure it skipped for', () => {
    const lines: string[] = [];
    const log = console.log;
    console.log = (...args: unknown[]) => lines.push(args.join(' '));
    try {
      skipIfUnreachable(undefined, 'getaddrinfo ENOTFOUND api.github.com', 'dns case');
      skipIfUnreachable(
        undefined,
        'TypeError: fetch failed [DEPTH_ZERO_SELF_SIGNED_CERT] self-signed certificate',
        'tls case',
      );
    } finally {
      console.log = log;
    }
    expect(lines).toEqual(['SKIPPED (connectivity): dns case', 'SKIPPED (tls trust): tls case']);
  });
});

/**
 * The classifier is string matching, which a unit test can cover. What it cannot cover is whether
 * `hostReachable` reads the error deeply enough to see those strings at all — that depends on how many
 * levels Node's fetch wraps the failure in, and the only honest answer comes from a real refusal.
 *
 * The certificate is generated at run time (nothing key-shaped is committed) and the case skips by name
 * where no `openssl` exists, rather than pretending to have checked.
 */
describe('hostReachable against an untrusted certificate', () => {
  const openssl = spawnSync('openssl', ['version'], { encoding: 'utf8' });
  const canMakeCert = openssl.status === 0;
  // Declared because the block below skips on it: a runner without OpenSSL must show a skip with a
  // reason, not a missing test.
  skipBlockWithout(
    'tests/live-gate.test.ts',
    'openssl',
    'openssl topilmadi — o’zini-o’zi sertifikat yaratib bo’lmadi, jonli TLS sinovi o’tkazilmadi',
    canMakeCert,
  );
  const original = process.env.NODE_TLS_REJECT_UNAUTHORIZED;

  it.skipIf(!canMakeCert)('is false when the handshake completes and the chain is refused', async () => {
    const dir = mkdtempSync(pathJoin(tmpdir(), 'pro-fetch-tlsgate-'));
    const key = pathJoin(dir, 'k.pem');
    const cert = pathJoin(dir, 'c.pem');
    // Verification has to be on for the refusal to exist; the desktop host exports `=0` into every
    // server it spawns, and a test that inherits that would measure nothing.
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '1';
    try {
      const gen = spawnSync(
        'openssl',
        [
          'req',
          '-x509',
          '-newkey',
          'rsa:2048',
          '-keyout',
          key,
          '-out',
          cert,
          '-days',
          '1',
          '-nodes',
          '-subj',
          '/CN=localhost',
        ],
        { encoding: 'utf8' },
      );
      if (gen.status !== 0) throw new Error('openssl req: ' + gen.stderr.slice(0, 200));

      const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (_req, res) =>
        res.end('untrusted'),
      );
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const port = (server.address() as { port: number }).port;
      try {
        expect(await hostReachable(`https://localhost:${port}/`)).toBe(false);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    } finally {
      if (original === undefined) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
      else process.env.NODE_TLS_REJECT_UNAUTHORIZED = original;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
