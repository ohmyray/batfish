'use strict';

import stripSiteBasePath, {
  stripUrlPrefix
} from '../packages/core/src/server/middleware/strip-site-base-path';

describe('stripUrlPrefix', () => {
  test('removes a matching prefix only at a path boundary', () => {
    expect(stripUrlPrefix('/foo/about/', '/foo')).toBe('/about/');
    expect(stripUrlPrefix('/foo', '/foo')).toBe('/');
    expect(stripUrlPrefix('/foobar', '/foo')).toBe('/foobar');
    expect(stripUrlPrefix('/assets/app.js', '/assets')).toBe('/app.js');
    expect(stripUrlPrefix('/assetsfoo', '/assets')).toBe('/assetsfoo');
  });

  test('leaves URLs unchanged when the prefix is empty', () => {
    expect(stripUrlPrefix('/about/', '')).toBe('/about/');
  });

  test('middleware assigns the normalized URL and calls next', () => {
    const req = { url: '/foo/about/' };
    const next = vi.fn();
    stripSiteBasePath('/foo')(req, {}, next);
    expect(req.url).toBe('/about/');
    expect(next).toHaveBeenCalledTimes(1);
  });
});
