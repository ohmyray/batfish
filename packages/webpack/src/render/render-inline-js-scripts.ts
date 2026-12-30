import { createRequire } from 'node:module';

import fs from 'fs';
import type { BatfishInlineJsEntry } from '@israyyo/batfish-types';

const require = createRequire(import.meta.url);

let UglifyJs: any;

/**
 * Render configured inline JavaScript files as `<script>` tags.
 *
 * Each entry is read from disk and minified with UglifyJS unless
 * `uglify === false`. Closing `</script` sequences are escaped so the generated
 * HTML stays valid.
 *
 * @param inlineJsEntries - Inline script entries from `inlineJs` configuration.
 * @returns {string} Concatenated `<script>` tags, or an empty string when no entries are configured.
 * @example
 * ```ts
 * const html = renderInlineJsScripts([
 *   { filename: '/path/to/theme-init.js', uglify: false }
 * ]);
 * ```
 */
function renderInlineJsScripts(
  inlineJsEntries?: BatfishInlineJsEntry[]
): string {
  if (!inlineJsEntries) {
    return '';
  }

  return inlineJsEntries
    .map((jsData: BatfishInlineJsEntry) => {
      let code = fs.readFileSync(jsData.filename, 'utf8');
      if (jsData.uglify !== false) {
        if (!UglifyJs) {
          const uglifyModule = require('uglify-js');
          UglifyJs = uglifyModule.default || uglifyModule;
        }
        const uglified = UglifyJs.minify(code);
        if (uglified.error) throw uglified.error;
        code = uglified.code;
      }
      return `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`;
    })
    .join('\n');
}

export default renderInlineJsScripts;
