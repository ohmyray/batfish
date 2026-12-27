'use strict';

import fs from 'fs';
import UglifyJs from 'uglify-js';

function renderInlineJsScripts(inlineJsEntries: any) {
  if (!inlineJsEntries) {
    return '';
  }

  return inlineJsEntries
    .map((jsData: any) => {
      let code = fs.readFileSync(jsData.filename, 'utf8');
      if (jsData.uglify !== false) {
        const uglified = UglifyJs.minify(code);
        if (uglified.error) throw uglified.error;
        code = uglified.code;
      }
      return `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`;
    })
    .join('\n');
}

export default renderInlineJsScripts;
