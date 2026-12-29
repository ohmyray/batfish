'use strict';
import type { BatfishOptions } from '@israyyo/batfish-types';

import createLazyPostcssUrlPlugin from './lazy-postcss-url';

// PostCSS plugin that transforms all the URLs in some CSS to absolute URLs.
export default function postcssAbsoluteUrls(options: BatfishOptions) {
  const transformUrl = (originalUrl: any) => {
    if (/^data:/.test(originalUrl)) return originalUrl;
    try {
      return new URL(originalUrl, options.stylesheetUrl).href;
    } catch (error) {
      return originalUrl;
    }
  };

  return {
    postcssPlugin: 'postcss-absolute-urls',
    plugins: [
      createLazyPostcssUrlPlugin({
        url: (asset: any) => transformUrl(asset.url)
      })
    ]
  };
}
