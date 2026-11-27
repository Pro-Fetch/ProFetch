import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  MAX_DESCRIPTION_CHARS,
  checkRegistryMetadata,
  normaliseRepo,
  pickPublished,
  type RegistryMetadataInput,
} from '../scripts/mcp-registry-metadata.mjs';

/**
 * The metadata that the MCP Registry publishes on our behalf.
 *
 * `mcp-publisher publish` validates these claims remotely, and it validates the package too — so a
 * mistake is discovered either inside a release job (after npm has the version) or not at all (npm's
 * metadata says 761 tools while the registry measures 771, which is what today's published 1.2.0 does).
 * A check that runs before publishing, in `npm run check`, has to be tested itself or it is just a
 * claim with a file name attached.
 */

const PKG = {
  name: '@pro-fetch/mcp',
  version: '1.2.0',
  mcpName: 'io.github.someone/pro-fetch',
  repository: { url: 'git+https://github.com/Pro-Fetch/ProFetch.git' },
  description: '… 771 MCP tool, 47 kategoriya …',
};

/**
 * The shape a `server.json` has, with the fields the checks read left optional where a broken file may
 * leave them out. A literal typed as what a *correct* file looks like cannot express the malformed
 * fixtures below — the tests would have to cast, which is how a typecheck stops meaning anything.
 */
interface ServerFixture {
  $schema?: string;
  name?: string;
  description?: string;
  version?: string;
  repository?: { url?: string; source?: string };
  packages: Array<{
    registryType?: string;
    identifier?: string;
    version?: string;
    transport?: { type?: string };
    environmentVariables?: Array<{ name?: string; description?: string; isRequired?: boolean }>;
  }>;
}

const SERVER: ServerFixture = {
  $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
  name: 'io.github.someone/pro-fetch',
  description: '771 MCP tools: fetch, crawl, deep research — one stdio server, no account.',
  version: '1.2.0',
  repository: { url: 'https://github.com/Pro-Fetch/ProFetch', source: 'github' },
  packages: [
    {
      registryType: 'npm',
      identifier: '@pro-fetch/mcp',
      version: '1.2.0',
      transport: { type: 'stdio' },
      environmentVariables: [{ name: 'SEARCH_API_KEY', description: 'optional', isRequired: false }],
    },
  ],
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('mcp registry metadata', () => {
  it('accepts a consistent pair of documents', () => {
    expect(checkRegistryMetadata({ pkg: PKG, server: clone(SERVER) })).toEqual([]);
  });

  it('says the file is missing rather than passing on an undefined document', () => {
    const problems = checkRegistryMetadata({ pkg: PKG, server: null });
    expect(problems.length).toBe(1);
    expect(problems[0]).toContain('server.json');
  });

  it('refuses a package.json whose mcpName disagrees with server.json', () => {
    const pkg = { ...PKG, mcpName: 'io.github.someone/other' };
    const problems = checkRegistryMetadata({ pkg, server: clone(SERVER) });
    expect(problems.some((p) => p.includes('name mismatch') && p.includes('other'))).toBe(true);
  });

  it('refuses a package with no mcpName at all, because the registry will', () => {
    // Typed as the module's input rather than as `PKG`'s literal type, which makes `mcpName` required and
    // therefore says a `delete` on it cannot happen.
    const pkg: RegistryMetadataInput['pkg'] = { ...PKG };
    delete pkg.mcpName;
    const problems = checkRegistryMetadata({ pkg, server: clone(SERVER) });
    expect(problems.some((p) => p.includes('package.json.mcpName'))).toBe(true);
  });

  it('catches a description longer than the registry cap and reports both numbers', () => {
    const server = clone(SERVER);
    server.description = 'x'.repeat(MAX_DESCRIPTION_CHARS + 7);
    const problems = checkRegistryMetadata({ pkg: PKG, server });
    expect(problems.some((p) => p.includes('107 characters') && p.includes('caps it at 100'))).toBe(true);
  });

  it('catches an unnamespaced name, a stale version and a wrong transport', () => {
    const server = clone(SERVER);
    server.name = 'pro-fetch';
    server.version = '1.1.0';
    // The whole package entry rather than `server.packages[0].transport.type = 'sse'`: the fixture is
    // typed loosely on purpose (a broken file may leave any of these out), and a deep mutation of an
    // optional field is exactly the line the checker would have to be talked past.
    server.packages = [
      {
        registryType: 'npm',
        identifier: '@pro-fetch/mcp',
        version: '1.2.0',
        transport: { type: 'sse' },
        environmentVariables: [{ name: 'SEARCH_API_KEY', description: 'optional', isRequired: false }],
      },
    ];
    const problems = checkRegistryMetadata({ pkg: PKG, server });
    expect(problems.some((p) => p.includes('not a namespaced id'))).toBe(true);
    expect(problems.some((p) => p.includes('version mismatch: package.json 1.2.0 != server.json 1.1.0'))).toBe(true);
    expect(problems.some((p) => p.includes('transport') && p.includes('stdio'))).toBe(true);
  });

  it('catches a package identifier that is not this package', () => {
    const server = clone(SERVER);
    server.packages[0].identifier = 'pro-fetch';
    expect(checkRegistryMetadata({ pkg: PKG, server })).toEqual(
      expect.arrayContaining([expect.stringContaining('packages.identifier')]),
    );
  });

  it('requires every environment variable to be named and explained', () => {
    const server = clone(SERVER);
    server.packages[0].environmentVariables = [{ name: '' }, { name: 'X', description: '' }];
    const problems = checkRegistryMetadata({ pkg: PKG, server });
    // Three problems, not two: the first entry is missing both its name and its description, the second
    // only its description. Counting one problem per entry would hide half of what has to be fixed.
    expect(problems.filter((p) => p.includes('environmentVariables'))).toEqual([
      'packages.environmentVariables.entry 1: an entry has no name',
      'packages.environmentVariables.entry 1: no description',
      'packages.environmentVariables.X: no description',
    ]);
  });

  it('names the stale tool count in a published description, because npm is what people read first', () => {
    const server = clone(SERVER);
    const pkg = { ...PKG, description: 'Professional fetch - 761 MCP tool, 46 kategoriya' };
    const problems = checkRegistryMetadata({ pkg, server, manifest: { total: 771 } });
    expect(problems.some((p) => p.includes('says 761') && p.includes('measures 771'))).toBe(true);
  });

  it('reports a version npm does not have yet, and a published package without mcpName', () => {
    const absent = checkRegistryMetadata({ pkg: PKG, server: clone(SERVER), published: { version: '' } });
    expect(absent.some((p) => p.includes('not published yet'))).toBe(true);
    const stale = checkRegistryMetadata({
      pkg: PKG,
      server: clone(SERVER),
      published: { version: '1.2.0', mcpName: '' },
    });
    expect(stale.some((p) => p.includes('published package has no mcpName'))).toBe(true);
  });

  it('normalises repository spellings that differ only in transport sugar', () => {
    expect(normaliseRepo('git+https://github.com/Pro-Fetch/ProFetch.git')).toBe(
      normaliseRepo('https://github.com/pro-fetch/profetch'),
    );
    expect(normaliseRepo('git@github.com:Pro-Fetch/ProFetch.git')).toBe(
      normaliseRepo('https://github.com/Pro-Fetch/ProFetch'),
    );
  });

  it('reduces an npm packument to the fields the checks use', () => {
    const document = {
      description: 'outer',
      versions: { '1.2.0': { mcpName: 'io.github.someone/pro-fetch', description: 'inner' } },
    };
    expect(pickPublished(document, '1.2.0')).toEqual({
      version: '1.2.0',
      mcpName: 'io.github.someone/pro-fetch',
      description: 'inner',
    });
    // A version npm does not have must not read as "no description" — it reads as "absent".
    expect(pickPublished(document, '9.9.9')?.version).toBe('');
  });

  it('is satisfied by the repository exactly as committed', () => {
    // Not a fixture: the real files. If a release bumps package.json and forgets server.json, this is
    // where it surfaces — before a publish job does.
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    const server = JSON.parse(readFileSync(new URL('../server.json', import.meta.url), 'utf8'));
    const manifest = JSON.parse(readFileSync(new URL('../scripts/tool-counts.json', import.meta.url), 'utf8'));
    expect(checkRegistryMetadata({ pkg, server, manifest })).toEqual([]);
    expect(server.description.length).toBeLessThanOrEqual(MAX_DESCRIPTION_CHARS);
  });
});
