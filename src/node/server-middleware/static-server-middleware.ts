'use strict';

import url from 'url';
import path from 'path';
import nocache from 'nocache';
import historyApiFallback from 'connect-history-api-fallback';
import serveStatic from 'serve-static';
import stripSiteBasePath, { stripUrlPrefix } from './strip-site-base-path';

function getPagesWithInternalRouting(
  pagesData: Record<string, BatfishPageData>
) {
  return Object.keys(pagesData).reduce((memo: any, pagePath: any) => {
    const data = pagesData[pagePath];
    if (data.frontMatter.internalRouting) {
      memo.push(data);
    }
    return memo;
  }, []);
}

function createInternalRoutingMiddleware(
  batfishConfig: BatfishConfig,
  pagesData: Record<string, BatfishPageData>
) {
  const pagesWithInternalRouting = getPagesWithInternalRouting(pagesData);

  if (batfishConfig.spa) {
    return [historyApiFallback()];
  }

  if (pagesWithInternalRouting.length !== 0) {
    return pagesWithInternalRouting.map((pageData: BatfishPageData) => {
      return (req: any, res: any, next: any) => {
        const parsedUrl = url.parse(req.url);
        if (
          parsedUrl.pathname &&
          parsedUrl.pathname.startsWith(pageData.path) &&
          !path.extname(req.url)
        ) {
          req.url = stripUrlPrefix(pageData.path, batfishConfig.siteBasePath);
        }
        next();
      };
    });
  }
}

function serverStaticMiddleware(
  batfishConfig: BatfishConfig,
  pagesData: Record<string, BatfishPageData>
) {
  let middleware = [stripSiteBasePath(batfishConfig.siteBasePath), nocache()];

  const internalRoutingMiddleware = createInternalRoutingMiddleware(
    batfishConfig,
    pagesData
  );

  if (internalRoutingMiddleware) {
    middleware = middleware.concat(internalRoutingMiddleware);
  }

  middleware.push(serveStatic(batfishConfig.outputDirectory));

  return middleware;
}

export default serverStaticMiddleware;
