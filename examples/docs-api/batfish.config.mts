import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BatfishConfigInput } from '@israyyo/batfish-types';
import { docsApiPlugin } from '@israyyo/batfish-plugin-docs-api';
import { selectHttpSdkApi, selectParsedApi } from './src/data/selectors.ts';
import { SITE_BASE_PATH, SITE_ORIGIN } from './src/site-config.ts';

const siteRoot = path.dirname(fileURLToPath(import.meta.url));

/**
 * A compact documentation site that shows the full comment-to-API pipeline:
 * source JSDoc comments in `src/lib/notifications.ts` are parsed by the
 * `docsApiPlugin` Cordis service and written to a Markdown page, while a
 * build-time data selector feeds the same parsed model to an inspector page.
 */
export default function docsApiExample(): BatfishConfigInput {
  return {
    siteOrigin: SITE_ORIGIN,
    siteBasePath: SITE_BASE_PATH,
    pagesDirectory: path.join(siteRoot, 'src/pages'),
    stylesheets: [path.join(siteRoot, 'src/styles.css')],
    jsxtremeMarkdownOptions: {
      wrapper: path.join(siteRoot, 'src/components/page-shell.tsx')
    },
    dataSelectors: {
      parsedApi: () => selectParsedApi(siteRoot),
      parsedHttpSdk: () => selectHttpSdkApi(siteRoot)
    },
    plugins: [
      {
        plugin: docsApiPlugin,
        config: {
          root: siteRoot
        }
      }
    ]
  };
}
