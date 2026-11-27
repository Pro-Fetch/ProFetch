#!/usr/bin/env node
// CLI around `mcp-registry-metadata.mjs`: reads the real files, optionally compares with what npm serves.
//
// Run: `npm run verify:mcp-registry` (repo only) or `node scripts/verify-mcp-registry.mjs --published`
// (also asks npm). The publish workflow runs the `--published` variant after `npm publish`; `npm run check`
// runs the repo-only one, because a local gate must not depend on the network being reachable.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { checkRegistryMetadata, pickPublished } from './mcp-registry-metadata.mjs';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const PUBLISHED = process.argv.includes('--published');

const pkg = JSON.parse(read('package.json'));
const server = existsSync(path.join(root, 'server.json')) ? JSON.parse(read('server.json')) : null;
const manifest = existsSync(path.join(root, 'scripts/tool-counts.json'))
  ? JSON.parse(read('scripts/tool-counts.json'))
  : undefined;

let published = null;
if (PUBLISHED) {
  const url = `https://registry.npmjs.org/${encodeURIComponent(pkg.name).replace('%40', '@')}`;
  try {
    const res = await fetch(url, { headers: { accept: 'application/vnd.npm.install-v1+json, application/json' } });
    if (!res.ok) {
      console.error(`REGISTRY_METADATA_FAIL: npm answered ${res.status} for ${pkg.name}`);
      process.exit(1);
    }
    published = pickPublished(await res.json(), pkg.version);
  } catch (error) {
    console.error(`REGISTRY_METADATA_FAIL: npm could not be asked (${error.message})`);
    process.exit(1);
  }
}

const problems = checkRegistryMetadata({ pkg, server, manifest, published });
if (problems.length) {
  console.error('REGISTRY_METADATA_FAIL');
  for (const line of problems) console.error('- ' + line);
  process.exit(1);
}
console.log(
  `REGISTRY_METADATA_PASS name=${server.name} version=${server.version} description=${server.description.length}/${100}` +
    (published ? ` npm=${published.version || 'absent'}` : ' (repo only)'),
);
