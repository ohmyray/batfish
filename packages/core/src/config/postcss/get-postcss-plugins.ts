import { createRequire } from 'node:module';
import type { BatfishConfig } from '@israyyo/batfish-types';

import joinUrlParts from '../../shared/utils/join-url-parts';
import createLazyPostcssUrlPlugin from './lazy-postcss-url';

const require = createRequire(import.meta.url);

// Loading postcss-csso pulls in CSSO and css-tree, which costs tens of
// milliseconds at startup. Keep the same plugin shape so it can be passed to
// PostCSS and inspected normally, but only load the minifier when it runs.
export function createLazyPostcssCssoPlugin() {
  let plugin: any;
  return {
    postcssPlugin: 'postcss-csso',
    OnceExit(root: any, helpers: any) {
      if (!plugin) {
        const postcssCssoModule = require('postcss-csso');
        const postcssCsso = postcssCssoModule.default || postcssCssoModule;
        plugin = postcssCsso();
      }
      return plugin.OnceExit(root, helpers);
    }
  };
}

function getPostcssPlugins(
  batfishConfig: BatfishConfig,
  options: { minify?: boolean } = {}
) {
  let list: any[] = [
    // Copy all url-referenced assets to the outputDirectory.
    createLazyPostcssUrlPlugin({
      url: 'copy',
      assetsPath: './',
      useHash: true,
      hashOptions: {
        append: true
      }
    }),
    // Rewrite urls so they are root-relative. This way they'll work both from
    // inlined CSS (in the static build) and the stylesheet itself.
    createLazyPostcssUrlPlugin({
      url: (asset: any) => {
        const decodedUrl = decodeURIComponent(asset.url);
        // Skip absolute URLs, protocol-relative URLs, and hashes.
        if (/^(?:[a-z][a-z\d+\-.]*:|\/\/|#)/i.test(decodedUrl)) {
          return asset.url;
        }
        return joinUrlParts(
          batfishConfig.siteBasePath,
          batfishConfig.publicAssetsPath,
          decodedUrl
        );
      }
    })
  ];

  if (batfishConfig.postcss.plugins) {
    list = batfishConfig.postcss.plugins.concat(list);
  }

  if (batfishConfig.production && options.minify !== false) {
    list.push(createLazyPostcssCssoPlugin());
  }

  return list;
}

export default getPostcssPlugins;
