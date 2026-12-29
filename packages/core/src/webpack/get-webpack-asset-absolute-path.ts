'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';

// Get the absolute path to an asset referenced by a relative path in
// assets.json, which Webpack generates.
function getWebpackAssetAbsolutePath(
  batfishConfig: BatfishConfig,
  assetPath: any
) {
  let pathWithoutBase = assetPath;
  if (batfishConfig.siteBasePath) {
    pathWithoutBase = assetPath.replace(
      new RegExp(`^${batfishConfig.siteBasePath}`),
      ''
    );
  }
  return path.join(batfishConfig.outputDirectory, pathWithoutBase);
}

export default getWebpackAssetAbsolutePath;
