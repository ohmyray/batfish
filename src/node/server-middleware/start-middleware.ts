'use strict';

import historyApiFallback from 'connect-history-api-fallback';
import stripSiteBasePath from './strip-site-base-path';

function startMiddleware(batfishConfig) {
  const stripAssets = (req, res, next) => {
    if (req.url.startsWith(batfishConfig.publicAssetsPath)) {
      req.url = req.url.replace(batfishConfig.publicAssetsPath, '') || '/';
    }
    next();
  };

  return [
    historyApiFallback(),
    stripSiteBasePath(batfishConfig.siteBasePath),
    stripAssets
  ];
}

export default startMiddleware;
