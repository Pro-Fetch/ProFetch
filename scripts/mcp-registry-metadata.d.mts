// Types for `mcp-registry-metadata.mjs`, so the unit test that exercises it is typechecked too.
//
// The script is JavaScript on purpose — it runs inside `npm run check` and inside the publish job, where a
// build step would be one more thing to fail. What it must not be is invisible to the checker: the test
// file imports these functions, and without a declaration every call site is `any`, which is how a test
// can assert against a field the module never returns.

export declare const MAX_DESCRIPTION_CHARS: number;

export interface PublishedPackage {
  version: string;
  mcpName?: string;
  description?: string;
}

export interface RegistryMetadataInput {
  pkg: {
    name: string;
    version?: string;
    description?: string;
    mcpName?: string;
    repository?: string | { url?: string };
  };
  server: unknown;
  manifest?: { total?: number } | null;
  published?: PublishedPackage | null;
}

/** Every inconsistency found between `package.json` and `server.json`; empty means the metadata agrees. */
export declare function checkRegistryMetadata(input: RegistryMetadataInput): string[];

/** The same repository, however either file spelled it. */
export declare function normaliseRepo(url: string): string;

/** An npm packument reduced to the fields the checks read. */
export declare function pickPublished(document: unknown, version: string): PublishedPackage | null;
