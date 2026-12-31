import type { BatfishConfig } from '@israyyo/batfish-types';

import historyApiFallback from 'connect-history-api-fallback';
import stripSiteBasePath, { stripUrlPrefix } from './strip-site-base-path';

function startMiddleware(batfishConfig: BatfishConfig) {
  const stripAssets = (req: any, res: any, next: any) => {
    req.url = stripUrlPrefix(req.url, batfishConfig.assetsDir);
    next();
  };

  return [
    historyApiFallback(),
    stripSiteBasePath(batfishConfig.base),
    stripAssets
  ];
}

export default startMiddleware;
