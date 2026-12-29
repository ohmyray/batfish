'use strict';

import postcss from 'postcss';
import createLazyAutoprefixerPlugin from '../packages/core/src/config/lazy-autoprefixer';

describe('createLazyAutoprefixerPlugin', () => {
  test('keeps the autoprefixer plugin shape without running the plugin', () => {
    const plugin = createLazyAutoprefixerPlugin(['Chrome >= 60']);
    expect(plugin).toMatchObject({
      browsers: ['Chrome >= 60'],
      options: { overrideBrowserslist: ['Chrome >= 60'] },
      postcssPlugin: 'autoprefixer'
    });
    expect(typeof plugin.prepare).toBe('function');
    expect(typeof plugin.info).toBe('function');
  });

  test('loads autoprefixer and applies prefixes when PostCSS prepares it', async () => {
    const plugin = createLazyAutoprefixerPlugin(['Safari >= 10']);
    const result = await postcss([plugin]).process('a { user-select: none; }', {
      from: undefined
    });
    expect(result.css).toContain('-webkit-user-select');
  });
});
