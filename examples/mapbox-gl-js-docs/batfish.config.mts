import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BatfishConfigInput } from '@israyyo/batfish-types';
import rehypeSiteLinks from './src/rehype/site-links.ts';
import { selectors } from './src/data/selectors.ts';
import { SITE_BASE_PATH, SITE_ORIGIN } from './src/site-config.ts';

const siteRoot = path.dirname(fileURLToPath(import.meta.url));

// The downstream mapbox-gl-js-docs site adds two small custom loaders for
// example pages: `?code` exposes the raw HTML as a string, and `?iframe`
// wraps the same HTML in a standalone demo document and emits it as an asset.
// Batfish supports this through the public `webpack.loaders` option.
export default function mapboxGlJsDocsExample(): BatfishConfigInput {
  return {
    siteBasePath: SITE_BASE_PATH,
    siteOrigin: SITE_ORIGIN,
    pagesDirectory: path.join(siteRoot, 'src/pages'),
    stylesheets: [path.join(siteRoot, 'src/styles/site.css')],
    applicationWrapperPath: path.join(
      siteRoot,
      'src/components/application-wrapper.tsx'
    ),
    inlineJs: [
      { filename: path.join(siteRoot, 'src/vendor/page-shell-init.js') }
    ],
    hijackLinks: true,
    manageScrollRestoration: true,
    markdownOptions: {
      wrapper: path.join(siteRoot, 'src/components/page-shell.tsx'),
      rehypePlugins: [rehypeSiteLinks]
    },
    dataSelectors: selectors,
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
    ignoreWithinPagesDirectory: ['**/*.html']
  };
}
