import { defineTool } from '../../core/tool.js';
import { runBrowserTool } from '../../core/browser-tools.js';

/**
 * pro_browser_browser_type — Type text into an input by selector
 * Pack: browser (pro-fetch)
 */
export default defineTool({
  name: 'pro_browser_browser_type',
  description: 'Type text into an input by selector',
  category: 'browser',
  // This is the schema a red-team pass described as "drift", and it was worse than drift: the tool read
  // `input.text` while the published schema declared neither `text` nor `value`, and every schema in this
  // registry is closed (`additionalProperties: false`), so the only argument this tool exists to take
  // could not be passed at all. Calling it filled an empty string and reported success.
  //
  // `url` was declared and is never read here (only `browser_open` navigates), and `session_id` — which
  // the engine does read — was not declared, so a second session could not be addressed. Both are
  // corrected below.
  inputSchema: {
    type: 'object',
    properties: {
      session_id: { type: 'string', description: 'Sessiya idsi (default: default)' },
      selector: { type: 'string', description: 'CSS selektor (majburiy)' },
      text: { type: 'string', description: 'Kiritiladigan matn; maydonni tozalash uchun bo‘sh satr' },
      value: { type: 'string', description: '`text` ning ikkinchi nomi (ixtiyoriy)' },
      timeout_ms: { type: 'number', description: 'Playwright amaliyoti uchun kutish ms (default 10000)' },
    },
    required: ['selector'],
  },
  async handler(input) {
    return runBrowserTool('pro_browser_browser_type', input);
  },
});
