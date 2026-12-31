import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SiteConfigInput } from '@israyyo/batfish-types';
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
export default function docsApiExample(): SiteConfigInput {
  return {
    origin: SITE_ORIGIN,
    base: SITE_BASE_PATH,
    srcDir: path.join(siteRoot, 'src/pages'),
    styles: [path.join(siteRoot, 'src/styles.css')],
    markdown: {
      wrapper: path.join(siteRoot, 'src/components/page-shell.tsx')
    },
    data: {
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
