# Distribution — where pro-fetch has to appear to be found

Written 2026-11-18. Every claim says where it came from. Two kinds of statement live here: **measured**
(read from this repository or from a first-party page on that date) and **reported** (a secondary source,
named as one, not yet confirmed against the provider itself). Nothing here is a memory of how things were.

## What pro-fetch is, distribution-wise

Measured from this repository on 2026-11-18:

- The package is on npm: `npm view @pro-fetch/mcp version` → `1.2.0`.
- It is a **stdio** server (`bin: { "pro-fetch": "dist/server.js" }`), started by the client as a local
  process. There is no hosted URL and no OAuth endpoint.
- The registry holds 771 tools; all 771 carry `annotations`, 626 declare `readOnlyHint: true`, 120
  `destructiveHint: true`, 416 `openWorldHint: true`, and **0 carry a `title`**.
- The GitHub repository (`Pro-Fetch/ProFetch`) has 20 topics, including `mcp-server`; `modelcontextprotocol`
  is not among them.
- npm keywords include `mcp` and `model-context-protocol`; `modelcontextprotocol` (the spelling several
  directories search for) was missing until this file landed.

The stdio shape is the single most important fact below: several of the biggest surfaces only list servers
that answer at a public URL.

## Publish here first: the official MCP Registry

Measured from `github.com/modelcontextprotocol/registry` (README and `docs/…/quickstart.mdx`) on 2026-11-18:

- Publishing is **not** a pull request. Adding `server.json` to that repository, or to `data/seed.json`,
  does nothing. You publish from your own project with the `mcp-publisher` CLI (`init`, `login`,
  `validate`, `publish`).
- For npm packages the registry verifies the package matches the metadata, which requires
  `"mcpName": "<server name>"` in `package.json`. This repository now carries
  `io.github.shuhratbek856-sudo/pro-fetch` in both `package.json` and `server.json`, which is what the
  quickstart asks for.
- Namespace ownership: with GitHub authentication the name must start with `io.github.<that github
  account>/`. DNS or HTTP verification is the alternative for a custom domain.
- The registry's own validation caps `description` at 100 characters; `server.json` is written inside that.
- The API is frozen at v0.1 while v1 development continues, and the project is still labelled preview —
  data resets are possible.

Consequence, and it is the reason to do this one first: directories crawl the registry. Glama,
mcp.directory and PulseMCP are reported to index it automatically (reported: linklyhq.com/blog/
mcp-server-directories, 2026-08-17; not confirmed by those sites here).

### What blocks the publish

1. `mcpName` only reaches the registry's checker once it is inside the published package, so the npm
   package has to be released again (1.2.1 or 1.3.0). Releasing is a separate decision; nothing here
   publishes it.
2. Publishing needs an interactive `mcp-publisher login github` (device flow in a browser) or GitHub
   OIDC from Actions. Neither is wired up. The repo already has npm OIDC in `.github/workflows/publish.yml`,
   and the registry documents an Actions path (`docs/…/github-actions.mdx`) for the same trick.

## The surfaces that want a URL, not a package

Claude's connector directory, Cursor's marketplace and Gemini's extension gallery are reported (same
source, 2026-08-17) to submit/ingest **remote** servers — `claude.com/connectors` reads a live tool list
over a remote transport and requires a Claude Team or Enterprise organisation plus a published privacy
policy; Cursor wants a `.cursor-plugin/plugin.json` plus a root `mcp.json` and open source; the Gemini
gallery indexes a repo that carries `gemini-extension.json` with an `httpUrl` and the
`gemini-cli-extension` topic, with no submission step at all.

A stdio npm server can still be listed on all of them the way users actually install it — through the
registry, npm and the directories — but it cannot appear in the "click Connect inside the assistant"
surfaces until there is a hosted streamable-HTTP endpoint. That is a product decision, not a listing
task: the server would need to run somewhere with per-user credentials and the SSRF/output guards
switched to a multi-tenant posture. Worth deciding deliberately, because it is the difference between
being installable and being discoverable by people who never search.

## Independent directories — what each one reportedly wants

All of this is reported (linklyhq.com/blog/mcp-server-directories, 2026-08-17 — one vendor's write-up of
their own submissions), ordered by the traffic it claims, and each should be checked on the site before
spending time on it:

| Surface | How a listing happens | Cost | Note |
| --- | --- | --- | --- |
| npm | already published | — | keywords now include `modelcontextprotocol`; needs a release to take effect |
| GitHub topics + About field | repo settings | free | `mcp-server` already set; `modelcontextprotocol` is not |
| Glama, mcp.directory, PulseMCP, ClaudePluginHub | auto-indexed from GitHub/registry; each lets you *claim* the listing | free | claim it — a claimed listing beats an anonymous scrape |
| Smithery | publish at `smithery.ai/new`, then fill Settings | free | reported to scan live tools and score them |
| mcpservers.org | `/submit` form | free ($39 optional) | |
| mcp.so | `$39 premium tier` reportedly the only path | $39 | the source above says it paid, the listing did not appear in site search, and a duplicate stub was auto-created with the wrong auth type — treat as low-priority |
| Cline marketplace | a GitHub issue with repo URL + 400×400 PNG logo | free | Cline installs by reading the README, so an `llms-install.md` matters |
| Docker MCP catalog | PR to `docker/mcp-registry` | free | accepts remote servers; an npm/stdio entry may not fit — check before writing |
| punkpeye/awesome-mcp-servers | PR adding one line to a category | free | ~90k stars, heavily crawled |
| LobeHub | GitHub OAuth granting **read+write to all your repos, gists, workflows and orgs** | free | declined in the source above for that reason; sensible to decline |

## Cheap, real levers before any submission

Measured gaps in this repository, in the order that costs least per user reached:

1. **`title` on tools.** 0 of 771. Directories and the assistant marketplaces render a title; a good one is
   already implicit in the `description` we maintain, so this is a mechanical change with a visible payoff.
2. **Three descriptions shorter than 20 characters** (measured) — the same listings show those as blanks.
3. **An `llms-install.md`** (or a README line that is the install block alone): Cline and several
   auto-indexers read the README with an agent, and ClaudePluginHub renders it as the listing page.
4. **A one-line homepage in the README's first paragraph** — the same reason.
5. **GitHub topic `modelcontextprotocol`** and the About field — one setting, no code.

## Commands, when the release decision is made

```bash
# 1. release the package so mcpName/keywords are visible
npm version 1.3.0 && npm publish --access public

# 2. validate the metadata without sending anything
npx -y mcp-publisher validate server.json

# 3. authenticate (device flow) and publish the metadata
npx -y mcp-publisher login github
npx -y mcp-publisher publish

# 4. check it landed
curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.shuhratbek856-sudo/pro-fetch"
```

Step 2 has not been run: the attempt to fetch `mcp-publisher` for Windows through this project's own
`pro_fetch_download_file` failed, and that failure is what exposed the `error.code` envelope bug fixed in
the same change as this file (see `tests/structured-error.test.ts`). Once the download path works, run
step 2 and record the output here rather than trusting this list.
