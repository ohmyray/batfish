import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SiteConfigInput } from '@israyyo/batfish-types';
import rehypeSiteLinks from './src/rehype/site-links.ts';
import { selectors } from './src/data/selectors.ts';
import { SITE_BASE_PATH, SITE_ORIGIN } from './src/site-config.ts';

const siteRoot = path.dirname(fileURLToPath(import.meta.url));

// The downstream mapbox-gl-js-docs site adds two small custom loaders for
// example pages: `?code` exposes the raw HTML as a string, and `?iframe`
// wraps the same HTML in a standalone demo document and emits it as an asset.
// Batfish supports this through the public `webpack.loaders` option.
export default function mapboxGlJsDocsExample(): SiteConfigInput {
  return {
    base: SITE_BASE_PATH,
    origin: SITE_ORIGIN,
    srcDir: path.join(siteRoot, 'src/pages'),
    styles: [path.join(siteRoot, 'src/styles/site.css')],
    appWrapper: path.join(siteRoot, 'src/components/application-wrapper.tsx'),
    inlineJs: [
      { filename: path.join(siteRoot, 'src/vendor/page-shell-init.js') }
    ],
    router: {
      links: true,
      scrollRestoration: true
    },
    markdown: {
      wrapper: path.join(siteRoot, 'src/components/page-shell.tsx'),
      rehypePlugins: [rehypeSiteLinks]
    },
    data: selectors,
    webpack: {
      loaders: [
        {
          test: /\.html$/,
          resourceQuery: /code/,
          type: 'javascript/auto',
          use: [
            {
              loader: path.join(siteRoot, 'loaders/example-code-loader.cjs')
            }
          ]
        },
        {
          test: /\.html$/,
          resourceQuery: /iframe/,
          type: 'javascript/auto',
          use: [
            {
              loader: path.join(siteRoot, 'loaders/example-iframe-loader.cjs'),
              options: {
                publicPath: `${SITE_BASE_PATH}/assets/`
              }
            }
          ]
        }
      ]
    },
    pages: {
      ignore: ['**/*.html']
    }
  };
}
