'use strict';

import fs from 'fs';
import renderInlineJsScripts from '../packages/webpack/src/render/render-inline-js-scripts';

describe('renderInlineJsScripts', () => {
  test('escapes closing script tags in inline JS', () => {
    vi.spyOn(fs, 'readFileSync').mockReturnValue(
      'var s = "</script><script>alert(1)</script>";'
    );
    const result = renderInlineJsScripts([
      { filename: 'inline.js', uglify: false }
    ]);
    expect(result).not.toContain('</script><script>');
    expect(result).toContain('<\\/script>');
    vi.restoreAllMocks();
  });
});
