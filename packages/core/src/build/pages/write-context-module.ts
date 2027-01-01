import type { BatfishConfig, BatfishPageData } from '@israyyo/batfish-types';

import path from 'path';
import slugg from 'slugg';
import micromatch from 'micromatch';
import getPagesData from './get-pages-data';
import type { PagesDataCache } from './get-pages-data';
import writePageModule from './write-page-module';
import type { PageModuleContentCache } from './write-page-module';
import writeDataModules from './write-data-modules';
import writeFileIfChanged from '../../shared/fs/write-file-if-changed';
import { normalizePath } from '../../shared/utils/normalize-path';
import { getRouteManifestPath } from './route-manifest';
import type { BatfishRouteManifestEntry } from './route-manifest';

export interface WriteContextModuleOptions {
  pagesDataCache?: PagesDataCache;
  pageModuleCache?: PageModuleContentCache;
  changedPageFiles?: Iterable<string>;
  /** When provided, resolve pages through this function instead of direct filesystem discovery. */
  discoverPages?: () => Promise<Record<string, BatfishPageData>>;
}

// Create a JS module that can be used during Webpack compilation,
// exposing important things. See the type definition for BatfishContext.
// The file is written to the cacheDir and made available with a
// Webpack alias. **Intended for internal use only.**
// Looking at a generated batfish-context.js file will help a lot if you're
// trying to understand how this works.
// Returned Promise resolves with the absolute path to the written module file.
function writeContextModule(
  batfishConfig: BatfishConfig,
  options: WriteContextModuleOptions = {}
) {
  const filePath = path.join(batfishConfig.cacheDir, 'batfish-context.js');

  const pagesDataPromise = options.discoverPages
    ? options.discoverPages()
    : options.pagesDataCache
    ? getPagesData(batfishConfig, {
        cache: options.pagesDataCache,
        changedPageFiles: options.changedPageFiles
      })
    : getPagesData(batfishConfig);
  const changedPageFiles = options.changedPageFiles
    ? new Set(
        Array.from(options.changedPageFiles, (filePath) =>
          path.resolve(filePath)
        )
      )
    : undefined;
  const watchVersion =
    changedPageFiles && changedPageFiles.size > 0
      ? String(Date.now())
      : undefined;
  return pagesDataPromise.then((pagesData: Record<string, BatfishPageData>) => {
    // Construct a data object for the entire site.
    // Pages can load this data with siteData front-matter
    const siteData = {
      pages: Object.values(pagesData)
    };
    const isSpa = batfishConfig.spa;

    // This will be overridden if the user has defined a 404 file.
    let notFoundStringifiedRouteData = `{
      path: '',
      getPage: () => { throw new Error('No matching route.'); },
      is404: true
    }`;

    // Our aim is to write a file, not create a JS data structure.
    // So we stringify each item as we build it. We'll accumulate
    // this array asynchronously (order doesn't matter), then
    // join the items to create the fully stringified list, ready
    // to be written.
    const stringifiedRoutes: any[] = [];
    const routeManifest: BatfishRouteManifestEntry[] = [];
    // index is used to keep these routes in the original order
    const stringifyPageRoute = (pagePath: any, index: number) => {
      const pageData = pagesData[pagePath];

      const pageAllowlist = batfishConfig.pages?.include;
      if (pageAllowlist && !micromatch.any(pageData.path, pageAllowlist)) {
        return Promise.resolve();
      }

      const pageVersion =
        watchVersion && changedPageFiles?.has(path.resolve(pageData.filePath))
          ? watchVersion
          : undefined;
      let writePage: Promise<string>;
      if (options.pageModuleCache) {
        writePage = pageVersion
          ? writePageModule(
              batfishConfig,
              pageData,
              options.pageModuleCache,
              pageVersion
            )
          : writePageModule(batfishConfig, pageData, options.pageModuleCache);
      } else {
        writePage = pageVersion
          ? writePageModule(batfishConfig, pageData, undefined, pageVersion)
          : writePageModule(batfishConfig, pageData);
      }
      return writePage.then((pageModuleFilePath: any) => {
        const chunkName = pageData.is404
          ? 'not-found'
          : slugg(pagePath) || 'home';
        const is404Property = pageData.is404 ? 'is404: true,' : '';
        // "eager" mode (as opposed to the default "lazy" mode) means the import
        // will not create a separate async chunk, but will be bundled up with
        // its parent.
        const webpackMode = isSpa ? '/* webpackMode: "eager" */\n' : '';
        const internalRoutingProperty = pageData.frontMatter.internalRouting
          ? 'internalRouting: true,'
          : '';

        const stringifiedRouteData = `{
            path: ${JSON.stringify(pagePath)},
            getPage: () => import(
              /* webpackChunkName: ${JSON.stringify(chunkName)} */
              ${webpackMode}${JSON.stringify(normalizePath(pageModuleFilePath))}
            ),
            ${internalRoutingProperty}
            ${is404Property}
          }`;

        if (pageData.is404) {
          notFoundStringifiedRouteData = stringifiedRouteData;
        }

        // Maintain order to avoid unnecessary cache busting.
        stringifiedRoutes[index] = stringifiedRouteData;
        routeManifest[index] = {
          path: pagePath,
          chunkName,
          is404: Boolean(pageData.is404)
        };
      });
    };

    return writeDataModules(batfishConfig, siteData)
      .then(() => {
        // Sort before mapping to get the paths in a deterministic order.
        // (There cannot be duplicate paths, so no need to worry about unstable
        // sorts.)
        return Promise.all(
          Object.keys(pagesData).sort().map(stringifyPageRoute)
        );
      })
      .then(() => {
        const stringifiedRoutesArray = `[${stringifiedRoutes
          .filter(Boolean)
          .join(',')}]`;
        // Webpack fills it with ansi colors so it's hard
        // to read in the devtools console. Strip those colors.
        const content = `
          export const batfishContext = {
            selectedConfig: {
              base: ${JSON.stringify(batfishConfig.base || '')},
              origin: ${JSON.stringify(batfishConfig.origin || '')},
              framework: ${JSON.stringify(batfishConfig.framework || 'react')},
              router: {
                links: ${String(batfishConfig.router.links)},
                prefetch: ${String(batfishConfig.router.prefetch)},
                progress: ${String(batfishConfig.router.progress)},
                scrollRestoration: ${String(
                  batfishConfig.router.scrollRestoration
                )}
              }
            },
            routes: ${stringifiedRoutesArray},
            notFoundRoute: ${notFoundStringifiedRouteData}
          };`;
        const manifestContent = JSON.stringify(
          routeManifest.filter(Boolean),
          null,
          2
        );
        return writeFileIfChanged(filePath, content).then(() =>
          writeFileIfChanged(
            getRouteManifestPath(batfishConfig),
            manifestContent
          )
        );
      })
      .then(() => filePath);
  });
}

export default writeContextModule;
