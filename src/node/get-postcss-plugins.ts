'use strict';

import postcssUrl from 'postcss-url';
import postcssCsso from 'postcss-csso';
import joinUrlParts from './join-url-parts';

function getPostcssPlugins(batfishConfig: BatfishConfig) {
  let list = [
    // Copy all url-referenced assets to the outputDirectory.
    postcssUrl({
      url: 'copy',
      assetsPath: './',
      useHash: true,
      hashOptions: {
        append: true
      }
    }),
    // Rewrite urls so they are root-relative. This way they'll work both from
    // inlined CSS (in the static build) and the stylesheet itself.
    postcssUrl({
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

  if (batfishConfig.postcssPlugins) {
    list = batfishConfig.postcssPlugins.concat(list);
  }

  if (batfishConfig.production) {
    list.push(postcssCsso());
  }

  return list;
}

export default getPostcssPlugins;
