'use strict';

import url from 'url';
import postcss from 'postcss';
import postcssUrl from 'postcss-url';

// PostCSS plugin that transforms all the URLs in some CSS to absolute URLs.
function postcssAbsoluteUrls(options: BatfishOptions) {
  const transformUrl = (originalUrl: any) => {
    if (/^data:/.test(originalUrl)) return originalUrl;
    return url.resolve(options.stylesheetUrl, originalUrl);
  };

  return postcssUrl({
    url: (asset: any) => transformUrl(asset.url)
  });
}

// @ts-expect-error postcss 8 运行时保留 plugin 别名
export default postcss.plugin('postcss-absolute-urls', postcssAbsoluteUrls);
