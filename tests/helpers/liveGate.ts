/**
 * Distinguishing "our code is wrong" from "the internet did not answer".
 *
 * Five suites in this repo call live third parties (Socrata portals, GitHub, example.com, a TLS
 * handshake) because the behaviour under test only exists against a real endpoint — a stubbed 429
 * proves the handler can parse a 429, nothing more. The cost showed up as builds that failed under
 * parallel load with `getaddrinfo ENOTFOUND`, which is a fact about the network, not about the code.
 *
 * So: a connectivity failure skips the case **by name**, and everything else still fails. An HTTP
 * 4xx/5xx from a host that answered is a product signal and is never skipped here — that is the
 * difference between a flaky suite and a blind one.
 */

const CONNECTIVITY = [
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ERR_NETWORK',
  'socket hang up',
  'Could not resolve host',
  'timed out',
  'LIVE_ENDPOINT_UNAVAILABLE',
  'DNS host manziliga resolve bo',
  // Measured 2026-11-27 against a real host that stopped answering: undici reports
  // `ConnectTimeoutError: Connect Timeout Error (attempted address: …, timeout: 10000ms)` with
  // `UND_ERR_CONNECT_TIMEOUT`. Neither the old `timed out` nor `ETIMEDOUT` matches that text, so a
  // host that merely took too long produced a failing test instead of a skipped one.
  'UND_ERR_CONNECT_TIMEOUT',
  'Connect Timeout Error',
];

/**
 * A certificate the runtime refuses to trust.
 *
 * Kept separate from `CONNECTIVITY` because it is a different sentence to read: the host answered, and
 * what failed is the identity check. Both mean "this machine cannot ask that endpoint a question", which
 * is why both skip — but a run that skipped 12 TLS cases and a run that skipped 12 DNS cases are not the
 * same problem, and the summary says which.
 *
 * The gap was measured on 2026-11-26 in a sandbox that intercepts TLS: `hostReachable('https://github.com/')`
 * returned **true** while every Node fetch to that host died with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, because
 * the outer message is the generic `fetch failed` and none of the codes below were on any list. The GitHub
 * suites therefore ran instead of skipping and failed — a red build describing a proxy as a bug. A
 * corporate MITM box is the same situation, and this gate is exactly where it should be recognised.
 *
 * `ERR_SSL_PROTOCOL_ERROR` and its siblings are deliberately *not* here: a protocol failure is what some
 * of the TLS suites in this repo assert, and skipping it would blind them.
 *
 * Which of these are seen on this machine and which are only reported elsewhere, because the difference
 * matters when the list is edited:
 *
 *   - `DEPTH_ZERO_SELF_SIGNED_CERT` / `self-signed certificate` — measured 2026-11-27 against a local
 *     HTTPS server holding a throwaway self-signed certificate: `TypeError: fetch failed` ← `Error:
 *     self-signed certificate; if the root CA is installed locally, try running Node.js with
 *     --use-system-ca [DEPTH_ZERO_SELF_SIGNED_CERT]`, two levels deep.
 *   - `ERR_TLS_CERT_ALTNAME_INVALID` — measured the same day, `Hostname/IP does not match certificate's
 *     altnames: …`, also two levels deep.
 *   - `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, `unable to verify the first certificate`,
 *     `SELF_SIGNED_CERT_IN_CHAIN`, `certificate has expired` — the red-team pass of 2026-11-26 reported
 *     these from a TLS-intercepting sandbox. Reproduced here? No: this machine has no such proxy, and the
 *     public test endpoints that should show an expired chain answered `ECONNRESET` instead, which the
 *     connectivity list already covers. They are kept because OpenSSL and older Node report them and the
 *     cost of an extra marker is a skipped test, not a wrong one.
 */
const TLS_TRUST = [
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT',
  'unable to verify the first certificate',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'self-signed certificate in certificate chain',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'self-signed certificate',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'certificate has expired',
  'CERT_UNTRUSTED',
];

export function isConnectivityFailure(text: string): boolean {
  return CONNECTIVITY.some((marker) => text.includes(marker)) || isTlsTrustFailure(text);
}

/** Whether the refusal came from certificate validation rather than from reaching the host. */
export function isTlsTrustFailure(text: string): boolean {
  return TLS_TRUST.some((marker) => text.includes(marker));
}

export type SkipFn = (() => void) | ((reason: string) => void);

/**
 * Skip the running test when the answer says the network, not the code, is at fault.
 *
 * `file` makes the skip a DECLARED one. The runner treats an undeclared skip as a failure — that rule is
 * what catches a suite where a third of the assertions never ran — so a helper that skips silently turns
 * a machine without network into a red build that never says why. Measured consequence: three CI jobs
 * failed on `TEST_RUN_FAIL` whose only cause was skips made here and in `describe.skipIf` without an
 * `ENV_SKIP` line.
 */
export function skipIfUnreachable(skip: SkipFn | undefined, text: string, what: string, file = ''): boolean {
  if (!isConnectivityFailure(text)) return false;
  console.log(`${isTlsTrustFailure(text) ? 'SKIPPED (tls trust)' : 'SKIPPED (connectivity)'}: ${what}`);
  if (file) console.log(`ENV_SKIP file=${file} capability=network reason=${what}`);
  if (skip) skip();
  return true;
}

/**
 * Can this host be reached at all right now?
 *
 * A response of any status means yes — a 403 from GitHub is a product question this suite answers.
 * Only a failure to reach the host counts as offline.
 */
export async function hostReachable(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { method: 'GET' });
    return response.status > 0;
  } catch (error) {
    // Node's fetch wraps everything as `TypeError: fetch failed`; the reason that matters — ENOTFOUND,
    // ECONNREFUSED, a TLS failure — is one level down in `cause`. Reading only the outer message made
    // an unreachable host look "reachable", which is the one wrong answer this helper may give.
    const chain = error as {
      message?: string;
      cause?: { message?: string; code?: string; cause?: { message?: string; code?: string } };
    };
    const cause = chain.cause;
    // Three levels, because undici wraps: `fetch failed` → the socket error → the TLS error that carries
    // the code worth reading. Two levels was enough for a DNS failure and not for a proxy.
    const text = [chain.message, cause?.message, cause?.code, cause?.cause?.message, cause?.cause?.code]
      .filter(Boolean)
      .join(' ');
    return !isConnectivityFailure(text);
  }
}

/** How many cases this run skipped for connectivity — so the number is visible, not silent. */
export function countSkipped(lines: string[]): number {
  return lines.filter((line) => line.startsWith('SKIPPED (connectivity)') || line.startsWith('SKIPPED (tls trust)'))
    .length;
}
