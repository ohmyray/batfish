'use strict';

import postcssUrl from 'postcss-url';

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
      postcssUrl({
        url: (asset: any) => transformUrl(asset.url)
      })
    ]
  };
}
