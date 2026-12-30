import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Context } from 'cordis';
import type { BatfishConfigInput } from '@israyyo/batfish-types';
import { docsApiPlugin } from '@israyyo/batfish-plugin-docs-api';
import { prepareDocsSite } from '../scripts/prepare-docs-site.ts';
import rehypeDocsLinks from './src/rehype-docs-links.ts';
import { absoluteLocalizedUrl } from './src/i18n.ts';
import { SITE_BASE_PATH, SITE_ORIGIN } from './src/site-meta.ts';

const siteRoot = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(siteRoot, '..');

// Rspack cannot fingerprint function-valued loader options (including the
// rehype plugin below), so include the Markdown pipeline sources in the
// persistent cache version. Editing any of them rebuilds cleanly; editing a
// Markdown page only rebuilds that page.
const markdownPipelineFiles = [
  'batfish.config.mts',
  'src/rehype-docs-links.ts',
  'src/i18n.ts',
  'src/site-meta.ts',
  'src/components/markdown-wrapper.tsx',
  'src/components/docs-layout.tsx',
  'src/components/site-chrome.tsx'
];

function computeMarkdownPipelineFingerprint(): string {
  const hash = crypto.createHash('sha256');
  for (const file of markdownPipelineFiles) {
    const filePath = path.join(siteRoot, file);
    hash.update(file);
    hash.update(fs.readFileSync(filePath));
  }
  return hash.digest('hex').slice(0, 16);
}

const markdownPipelineFingerprint = computeMarkdownPipelineFingerprint();

const prepareDocsSitePlugin = {
  name: 'docs-site-prepare',
  inject: ['batfishDocsApi'],
  apply(ctx: Context) {
    const sync = () => {
      prepareDocsSite({ root: repositoryRoot, log: false });
    };
    sync();
    ctx.on('batfish/docs-api/generated', sync);
  }
};

function versionPersistentCache(config: any) {
  if (!config.cache || typeof config.cache !== 'object') return config;
  return {
    ...config,
    cache: {
      ...config.cache,
      version: `${
        config.cache.version || 'docs'
      }-${markdownPipelineFingerprint}`
    }
  };
}

export default function docsSiteConfig(): BatfishConfigInput {
  return {
    siteOrigin: SITE_ORIGIN,
    siteBasePath: SITE_BASE_PATH,
    pagesDirectory: path.join(siteRoot, 'src/pages'),
    outputDirectory: path.join(siteRoot, 'dist'),
    temporaryDirectory: path.join(siteRoot, '.batfish_tmp'),
    stylesheets: [path.join(siteRoot, 'src/styles.css')],
    incremental: true,
    inlineJs: [{ filename: path.join(siteRoot, 'src/theme-init.js') }],
    sitemap: {
      alternates: (filepath) => {
        const pathname = filepath ? `/${filepath}` : '/';
        return [
          {
            hreflang: 'en',
            href: absoluteLocalizedUrl(SITE_ORIGIN, pathname, 'en')
          },
          {
            hreflang: 'zh-CN',
            href: absoluteLocalizedUrl(SITE_ORIGIN, pathname, 'zh')
          },
          {
            hreflang: 'x-default',
            href: absoluteLocalizedUrl(SITE_ORIGIN, pathname, 'en')
          }
        ];
      }
    },
    hijackLinks: true,
    manageScrollRestoration: true,
    jsxtremeMarkdownOptions: {
      wrapper: path.join(siteRoot, 'src/components/markdown-wrapper.tsx'),
      rehypePlugins: [rehypeDocsLinks]
    },
    webpackConfigClientTransform: versionPersistentCache,
    webpackConfigStaticTransform: versionPersistentCache,
    plugins: [
      {
        plugin: docsApiPlugin,
        config: {
          root: repositoryRoot
        }
      },
      prepareDocsSitePlugin
    ]
  };
}
