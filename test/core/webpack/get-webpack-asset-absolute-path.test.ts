import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';
import getWebpackAssetAbsolutePath from '../../../packages/core/src/webpack/utils/get-webpack-asset-absolute-path';

describe('getWebpackAssetAbsolutePath', () => {
  test('strips base from start and joins path to outDir', () => {
    expect(
      getWebpackAssetAbsolutePath(
        {
          base: '/foo',
          outDir: '/output/directory'
        } as BatfishConfig,
        '/foo/assets/foo/baz.js'
      )
    ).toBe(path.join('/output/directory', 'assets/foo/baz.js'));
  });

  test('works if there is no base', () => {
    expect(
      getWebpackAssetAbsolutePath(
        { outDir: '/output/directory' } as BatfishConfig,
        '/foo/assets/foo/baz.js'
      )
    ).toBe(path.join('/output/directory', 'foo/assets/foo/baz.js'));
  });
});
