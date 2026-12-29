'use strict';

import fs from 'fs';
import type { BatfishInlineJsEntry } from '@israyyo/batfish-types';

let UglifyJs: any;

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
