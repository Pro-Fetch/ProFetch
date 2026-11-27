// Registry metadata: what `server.json` promises, checked against what this repository actually is.
//
// The MCP Registry validates these claims when a server is published, and it does so partly against the
// package: an `mcpName` in `package.json` must match `server.json`'s `name`, and the version has to exist
// on npm. Finding that out inside a publish job — after the npm publish already happened — is the worst
// place to learn it, because the release is already public. So the same checks run in `npm run check`,
// from a module a unit test can reach, and the workflow calls it once more with `--published` to compare
// against what npm actually serves.
//
// Everything here is pure: the caller supplies the documents. No filesystem, no network — the same reason
// `count-sites.mjs` and `vitest-summary.mjs` are separate files.

/** The registry's own cap, from the publishing quickstart: a longer description fails validation. */
export const MAX_DESCRIPTION_CHARS = 100;

/**
 * @param {object} input
 * @param {object} pkg — parsed `package.json`
 * @param {object|null} server — parsed `server.json`, or null when the file is absent
 * @param {object} [manifest] — parsed `scripts/tool-counts.json`, when counts are being compared
 * @param {{version: string, mcpName?: string}|null} [published] — what npm serves for this release
 * @returns {string[]} problems; empty means the metadata is consistent
 */
export function checkRegistryMetadata({ pkg, server, manifest, published }) {
  const problems = [];

  if (!server) {
    return ['server.json: not found — `mcp-publisher publish` has nothing to send'];
  }

  if (typeof server.$schema !== 'string' || !server.$schema.startsWith('https://')) {
    problems.push('server.json.$schema: missing or not an https URL');
  }

  const name = String(server.name ?? '');
  if (!name) problems.push('server.json.name: empty');
  if (name && !/^(io\.github\.[a-z0-9][a-z0-9-]*|com\.[a-z0-9-]+|[a-z0-9-]+(\.[a-z0-9-]+)+)\//.test(name)) {
    problems.push(`server.json.name: "${name}" is not a namespaced id (e.g. io.github.<owner>/<server>)`);
  }
  if (pkg.mcpName && name && pkg.mcpName !== name) {
    problems.push(`name mismatch: package.json mcpName "${pkg.mcpName}" != server.json "${name}"`);
  }
  if (!pkg.mcpName) {
    problems.push('package.json.mcpName: missing — the registry refuses a package that does not carry it');
  }

  const description = String(server.description ?? '');
  if (!description) problems.push('server.json.description: empty');
  if (description.length > MAX_DESCRIPTION_CHARS) {
    problems.push(
      `server.json.description: ${description.length} characters, the registry caps it at ${MAX_DESCRIPTION_CHARS}`,
    );
  }

  if (server.version && pkg.version && server.version !== pkg.version) {
    problems.push(`version mismatch: package.json ${pkg.version} != server.json ${server.version}`);
  }

  const repoUrl = typeof pkg.repository === 'string' ? pkg.repository : (pkg.repository?.url ?? '');
  const serverRepo = server.repository?.url ?? '';
  if (repoUrl && serverRepo && normaliseRepo(repoUrl) !== normaliseRepo(serverRepo)) {
    problems.push(
      `repository mismatch: package.json ${normaliseRepo(repoUrl)} != server.json ${normaliseRepo(serverRepo)}`,
    );
  }

  const packages = Array.isArray(server.packages) ? server.packages : [];
  if (!packages.length) {
    problems.push('server.json.packages: empty — a package-based server must say which package it is');
  }
  for (const entry of packages) {
    if (entry.registryType !== 'npm') problems.push(`packages[${entry.registryType}]: this project publishes to npm`);
    if (entry.identifier !== pkg.name) {
      problems.push(`packages.identifier: "${entry.identifier}" != package.json name "${pkg.name}"`);
    }
    if (entry.version && entry.version !== pkg.version) {
      problems.push(`packages.version: ${entry.version} != package.json ${pkg.version}`);
    }
    if (entry.transport?.type !== 'stdio') {
      problems.push(`packages.transport: "${entry.transport?.type}" — this server is started as a stdio process`);
    }
    // Each defect is its own problem line, so a fix that handles one and misses the other still shows
    // up. An entry without a name is labelled by position — `packages.environmentVariables.: ...` (what
    // the name would have been, empty) is not something a person can act on.
    (entry.environmentVariables ?? []).forEach((variable, index) => {
      const label = variable.name || `entry ${index + 1}`;
      if (!variable.name) problems.push(`packages.environmentVariables.${label}: an entry has no name`);
      if (!variable.description) problems.push(`packages.environmentVariables.${label}: no description`);
    });
  }

  // The counts are the part that silently goes stale: a published description keeps advertising an old
  // catalogue long after the registry grew, and npm is what people read first.
  if (manifest && typeof manifest.total === 'number') {
    const publishedDescription = String(published?.description ?? pkg.description ?? '');
    const claimed = publishedDescription.match(/(\d+)\s+(?:MCP\s+)?tool/);
    if (claimed && Number(claimed[1]) !== manifest.total) {
      problems.push(
        `description tool count: says ${claimed[1]}, the registry measures ${manifest.total}` +
          (published ? ' (in what npm serves)' : ''),
      );
    }
  }

  if (published) {
    if (!published.version)
      problems.push('npm: this version is not published yet — the registry validates against the package');
    if (published.mcpName && pkg.mcpName && published.mcpName !== pkg.mcpName) {
      problems.push(`npm: published mcpName "${published.mcpName}" != repository "${pkg.mcpName}"`);
    }
    if (!published.mcpName) {
      problems.push(
        'npm: the published package has no mcpName — republish after adding it, or the registry rejects validation',
      );
    }
  }

  return problems;
}

/** Same repository, however either file spelled it: https, git+, .git, ssh form. */
export function normaliseRepo(url) {
  return String(url)
    .replace(/^git\+/, '')
    .replace(/^git@([^:]+):/, 'https://$1/')
    .replace(/\.git$/, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

/** The npm packument document reduced to the fields these checks care about. */
export function pickPublished(document, version) {
  if (!document || typeof document !== 'object') return null;
  const entry = document.versions?.[version];
  if (!entry) return { version: '', mcpName: '', description: String(document.description ?? '') };
  return {
    version,
    mcpName: String(entry.mcpName ?? ''),
    description: String(entry.description ?? ''),
  };
}
