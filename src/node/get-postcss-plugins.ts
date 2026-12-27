'use strict';

import postcssUrl from 'postcss-url';
import postcssCsso from 'postcss-csso';
import url from 'url';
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
        const parsedUrl = url.parse(decodeURIComponent(asset.url));
        // skip absolute paths and hashes
        if (parsedUrl.protocol || parsedUrl.hash === parsedUrl.href) {
          return asset.url;
        }
        return joinUrlParts(
          batfishConfig.siteBasePath,
          batfishConfig.publicAssetsPath,
          asset.url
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
