'use strict';

// Loading postcss-url pulls in its URL processors and helpers. Keep the same
// plugin shape so snapshots and PostCSS inspection remain stable, but only
// require the implementation when PostCSS runs the plugin.
function createLazyPostcssUrlPlugin(urlOptions: any) {
  let plugin: any;
  return {
    postcssPlugin: 'postcss-url',
    Once(styles: any, helpers: any) {
      if (!plugin) {
        const postcssUrlModule = require('postcss-url');
        const postcssUrl = postcssUrlModule.default || postcssUrlModule;
        plugin = postcssUrl(urlOptions);
      }
      return plugin.Once(styles, helpers);
    }
  };
}

export default createLazyPostcssUrlPlugin;
