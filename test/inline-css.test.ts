'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import inlineCss from '../src/node/inline-css';
import constants from '../src/node/constants';

describe('inlineCss', () => {
  test('inlines CSS into a small number of pages in-process', async () => {
    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-inline-css-test-')
    );
    try {
      const cssPath = path.join(dir, 'style.css');
      const htmlPath = path.join(dir, 'index.html');
      fs.writeFileSync(
        cssPath,
        '.used { color: red; } .unused { color: blue; }'
      );
      fs.writeFileSync(
        htmlPath,
        `<div class="used"></div>${constants.INLINE_CSS_MARKER}`
      );
      const notifications: string[] = [];
      await inlineCss(dir, cssPath, {
        verbose: true,
        minified: true,
        onNotification: (message: string) => notifications.push(message)
      });
      const html = fs.readFileSync(htmlPath, 'utf8');
      expect(html).not.toContain(constants.INLINE_CSS_MARKER);
      expect(html).toContain('<style>');
      expect(html).toContain('color: red');
      expect(html).not.toContain('color: blue');
      expect(notifications).toContain(`Inline CSS for ${htmlPath}.`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
