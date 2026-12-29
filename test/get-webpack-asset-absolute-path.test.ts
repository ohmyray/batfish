'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';
import getWebpackAssetAbsolutePath from '../packages/core/src/webpack/get-webpack-asset-absolute-path';

describe('getWebpackAssetAbsolutePath', () => {
  test('strips siteBasePath from start and joins path to outputDirectory', () => {
    expect(
      getWebpackAssetAbsolutePath(
        {
          siteBasePath: '/foo',
          outputDirectory: '/output/directory'
        } as BatfishConfig,
        '/foo/assets/foo/baz.js'
      )
    ).toBe(path.join('/output/directory', 'assets/foo/baz.js'));
  });

  test('works if there is no siteBasePath', () => {
    expect(
      getWebpackAssetAbsolutePath(
        { outputDirectory: '/output/directory' } as BatfishConfig,
        '/foo/assets/foo/baz.js'
      )
    ).toBe(path.join('/output/directory', 'foo/assets/foo/baz.js'));
  });
});
