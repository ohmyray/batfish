'use strict';

import fs from 'fs';
import UglifyJs from 'uglify-js';

function renderInlineJsScripts(inlineJsEntries) {
  if (!inlineJsEntries) {
    return '';
  }

  return inlineJsEntries
    .map((jsData) => {
      let code = fs.readFileSync(jsData.filename, 'utf8');
      if (jsData.uglify !== false) {
        const uglified = UglifyJs.minify(code);
        if (uglified.error) throw uglified.error;
        code = uglified.code;
      }
      return `<script>${code}</script>`;
    })
    .join('\n');
}

export default renderInlineJsScripts;
