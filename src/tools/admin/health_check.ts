import { executionStats } from '../../core/execution-engine.js';
import { networkConcurrencyStats } from '../../core/network-gate.js';
import { allTools, usageStats } from '../../core/tool.js';
import { levelOf, PROFILE_LEVELS, currentProfile } from '../../loader.js';
import { result, jsonBlock, fail } from '../../core/format.js';
import { estimateTokens, clipToTokens } from '../../core/chunker.js';
import { cache } from '../../core/cache.js';
import { bucketsSnapshot } from '../../core/ratelimit.js';
import { sqliteDriverInfo, sqliteFts5Support } from '../../core/sqlite-driver.js';
import { tail } from '../../core/log.js';

/**
 * pro_fetch_health_check — Run server self diagnostics
 * Pack: admin (REAL ✅) (pro-fetch)
 */
import { defineTool } from '../../core/tool.js';
import { view } from '../../core/input.js';
export default defineTool({
  name: 'pro_fetch_health_check',
  description: 'Run server self diagnostics',
  category: 'admin',
  inputSchema: {
    type: 'object',
    properties: {},
  },
  async handler(input) {
    const p = view(input);
    const runtime = executionStats();
    return jsonBlock('# Health check', {
      ok: true,
      uptime_sec: Math.round(process.uptime()),
      node: process.version,
      tools: allTools().length,
      cache: cache.stats(),
      // Which SQLite path this process got, and whether full-text search is available in it.
      sqlite: { driver: sqliteDriverInfo().driver ?? 'not chosen yet', fts5: await sqliteFts5Support() },
      execution: runtime.totals,
      network: networkConcurrencyStats(),
      configuredConcurrency: {
        // These are the values the code actually falls back to (`boundedEnv` calls in
        // `execution-engine.ts` and `network-gate.ts`). They used to read 32/8/32/4 here, which is a
        // different set from the defaults the server runs with — a health report that disagrees with the
        // code is worse than one that says nothing.
        tools: process.env.PRO_FETCH_MAX_CONCURRENCY ?? '64',
        perCategory: process.env.PRO_FETCH_MAX_CATEGORY_CONCURRENCY ?? '16',
        network: process.env.PRO_FETCH_MAX_NETWORK_CONCURRENCY ?? '64',
        perHost: process.env.PRO_FETCH_MAX_PER_HOST_CONCURRENCY ?? '8',
        queue: process.env.PRO_FETCH_MAX_QUEUE ?? '512',
      },
    });
  },
});
