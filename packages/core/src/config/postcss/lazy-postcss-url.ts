import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// Most stylesheets don't reference any assets. Detect URL declarations before
// loading postcss-url so URL-free styles don't pay for its processor modules.
const urlPresenceCache = new WeakMap<any, boolean>();

function containsUrlDeclaration(styles: any): boolean {
  const cached = urlPresenceCache.get(styles);
  if (cached !== undefined) return cached;
  let hasUrl = false;
  styles.walkDecls((decl: any) => {
    if (decl.value && /url\(/i.test(decl.value)) {
      hasUrl = true;
      return false;
    }
  });
  urlPresenceCache.set(styles, hasUrl);
  return hasUrl;
}

// Loading postcss-url pulls in its URL processors and helpers. Keep the same
// plugin shape so snapshots and PostCSS inspection remain stable, but only
// require the implementation when PostCSS runs the plugin.
function createLazyPostcssUrlPlugin(urlOptions: any) {
  let plugin: any;
  return {
    postcssPlugin: 'postcss-url',
    Once(styles: any, helpers: any) {
      if (!plugin) {
        if (!containsUrlDeclaration(styles)) return;
        const postcssUrlModule = require('postcss-url');
        const postcssUrl = postcssUrlModule.default || postcssUrlModule;
        plugin = postcssUrl(urlOptions);
      }
      return plugin.Once(styles, helpers);
    }
  };
}

export default createLazyPostcssUrlPlugin;
