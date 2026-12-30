'use strict';

import postcss from 'postcss';
import createLazyPostcssUrlPlugin from '../packages/core/src/config/lazy-postcss-url';

describe('createLazyPostcssUrlPlugin', () => {
  test('keeps the plugin shape without running the URL processor', () => {
    const plugin = createLazyPostcssUrlPlugin({ url: 'inline' });
    expect(plugin).toMatchObject({ postcssPlugin: 'postcss-url' });
    expect(typeof plugin.Once).toBe('function');
  });

  test('leaves stylesheets without url() declarations unchanged', async () => {
    const plugin = createLazyPostcssUrlPlugin({ url: 'inline' });
    const result = await postcss([plugin]).process(
      '.used { color: red; background: none; }',
      { from: undefined }
    );
    expect(result.css).toBe('.used { color: red; background: none; }');
  });

  test('loads the URL processor when a later stylesheet contains url()', async () => {
    const plugin = createLazyPostcssUrlPlugin({
      url: (asset: { url: string }) => `/static/${asset.url}`
    });
    const plain = await postcss([plugin]).process('.used { color: red; }', {
      from: undefined
    });
    expect(plain.css).toBe('.used { color: red; }');

    const withUrl = await postcss([plugin]).process(
      '.used { background: url(images/a.png); }',
      { from: undefined }
    );
    expect(withUrl.css).toBe(
      '.used { background: url(/static/images/a.png); }'
    );
  });

  test('processes stylesheets that already loaded the URL processor', async () => {
    const plugin = createLazyPostcssUrlPlugin({
      url: (asset: { url: string }) => `/static/${asset.url}`
    });
    const first = await postcss([plugin]).process(
      '.used { background: url(images/a.png); }',
      { from: undefined }
    );
    expect(first.css).toBe('.used { background: url(/static/images/a.png); }');

    const second = await postcss([plugin]).process('.used { color: red; }', {
      from: undefined
    });
    expect(second.css).toBe('.used { color: red; }');
  });
});
