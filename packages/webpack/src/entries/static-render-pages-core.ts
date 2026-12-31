import fs from 'fs';
import mkdirp from 'mkdirp';
import path from 'path';
import { batfishContext } from 'batfish-internal/context';
import renderInlineJsScripts from '../render/render-inline-js-scripts';
import { INLINE_CSS_MARKER } from '@israyyo/batfish-types';
import type { BatfishConfig, BatfishRoute } from '@israyyo/batfish-types';
import mapWithConcurrency, {
  DEFAULT_IO_CONCURRENCY
} from '../utils/map-with-concurrency';

const PAGE_CACHE_MANIFEST_PLACEHOLDER = '/*__BATFISH_PAGE_CACHE_MANIFEST__*/';
const PAGE_CACHE_CSS_URL_PLACEHOLDER = '__BATFISH_PAGE_CACHE_CSS_URL__';

export interface StaticRenderPageCacheOptions {
  cacheDirectory: string;
  routeKeys?: Record<string, string>;
  cssUrlPlaceholder?: boolean;
  templateCacheDirectory?: string;
  templateRouteKeys?: Record<string, string>;
  inlineCssTemplate?: boolean;
}

export interface StaticRenderPagesOptions {
  pageCache?: StaticRenderPageCacheOptions;
}

export interface RenderedPageInfo {
  routePath: string;
  cacheKey?: string;
  filePath: string;
}

export interface StaticRenderPagesResult {
  totalPages: number;
  renderedFiles: string[];
  renderedPages: RenderedPageInfo[];
}

async function writeFileIfChanged(
  filePath: string,
  content: string
): Promise<void> {
  try {
    const existing = await fs.promises.readFile(filePath, 'utf8');
    if (existing === content) return;
  } catch (error) {
    // Missing or unreadable files are simply written below.
  }
  await fs.promises.writeFile(filePath, content);
}

async function writeTemplateFile(
  filePath: string,
  content: string
): Promise<void> {
  await mkdirp(path.dirname(filePath));
  const temporary = `${filePath}.${process.pid}.${Math.random()
    .toString(36)
    .slice(2)}.tmp`;
  try {
    await fs.promises.writeFile(temporary, content);
    await fs.promises.rename(temporary, filePath);
  } catch (error) {
    await fs.promises.rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}

function convertFinalHtmlToTemplate(
  html: string,
  cssUrl?: string
): string | undefined {
  const styleStart = html.indexOf('<style>');
  const styleEnd = html.indexOf('</style>', styleStart + 7);
  if (styleStart === -1 || styleEnd === -1) return undefined;
  let templateHtml =
    html.slice(0, styleStart) +
    INLINE_CSS_MARKER +
    html.slice(styleEnd + '</style>'.length);
  if (cssUrl) {
    const href = `href='${cssUrl}'`;
    if (!templateHtml.includes(href)) return undefined;
    templateHtml = templateHtml
      .split(href)
      .join(`href='${PAGE_CACHE_CSS_URL_PLACEHOLDER}'`);
  }
  return templateHtml;
}

function getOutputFilePath(
  route: BatfishRoute,
  batfishConfig: BatfishConfig
): string {
  if (route.is404) {
    return path.join(batfishConfig.outDir, '404.html');
  }
  const baseRelativePath =
    route.path === batfishConfig.base
      ? '/'
      : route.path.slice(batfishConfig.base.length);
  return path.join(batfishConfig.outDir, baseRelativePath, 'index.html');
}

export type StaticHtmlPageRenderer = (options: any) => Promise<string> | string;

// Build a static render entry bound to one framework-specific HTML renderer.
export function createStaticRenderPages(
  renderHtmlPage: StaticHtmlPageRenderer
) {
  return function staticRenderPages(
    batfishConfig: BatfishConfig,
    assets: any,
    manifestJs: any,
    cssUrl: any,
    options: StaticRenderPagesOptions = {}
  ): Promise<StaticRenderPagesResult> {
    const inlineJsScripts = renderInlineJsScripts(batfishConfig.inlineJs);
    const pageCache = options.pageCache;
    const cleanManifestJs = manifestJs.replace(/\/\/#.*?map$/, '');
    const manifestScript = pageCache
      ? PAGE_CACHE_MANIFEST_PLACEHOLDER
      : cleanManifestJs;
    const useCssUrlPlaceholder = Boolean(
      pageCache?.cssUrlPlaceholder && cssUrl
    );
    const renderedCssUrl = useCssUrlPlaceholder
      ? PAGE_CACHE_CSS_URL_PLACEHOLDER
      : cssUrl;

    // Load the full stylesheet lazily, after DOMContentLoaded. The page will
    // still render quickly because it will have its own CSS injected inline.
    let css = '';
    if (renderedCssUrl) {
      if (batfishConfig.inlineCss) {
        const loadCssJs = `document.addEventListener('DOMContentLoaded',function(){var s=document.createElement('link');s.rel='stylesheet';s.href='${renderedCssUrl}';document.head.insertBefore(s, document.getElementById('loadCss'));});`;
        css = `<script id="loadCss">${loadCssJs}</script>`;
      } else {
        css = `<link rel="stylesheet" href="${renderedCssUrl}" />`;
      }
    }

    const appendToBody = [
      // The Webpack manifest is inlined because it is very small.
      `<script>${manifestScript}</script>`,
      `<script src="${assets.vendor.js}"></script>`,
      `<script src="${assets.app.js}"></script>`
    ];

    const renderedFiles: string[] = [];
    const renderedPages: RenderedPageInfo[] = [];

    const writePage = async (route: BatfishRoute) => {
      const outputFile = getOutputFilePath(route, batfishConfig);
      const cacheKey =
        pageCache && pageCache.routeKeys
          ? pageCache.routeKeys[route.path]
          : undefined;
      const templateKey =
        pageCache?.inlineCssTemplate && pageCache.templateRouteKeys
          ? pageCache.templateRouteKeys[route.path]
          : undefined;
      const templateFile =
        templateKey && pageCache?.templateCacheDirectory
          ? path.join(pageCache.templateCacheDirectory, `${templateKey}.html`)
          : undefined;
      const saveTemplateFromFinalHtml = async (cachedHtml: string) => {
        if (!templateFile) return;
        try {
          await fs.promises.access(templateFile);
          return;
        } catch (error) {
          // Missing template entries are derived from finalized cache entries.
        }
        const templateHtml = convertFinalHtmlToTemplate(cachedHtml, cssUrl);
        if (templateHtml !== undefined) {
          await writeTemplateFile(templateFile, templateHtml);
        }
      };
      if (cacheKey && pageCache) {
        const cacheFile = path.join(
          pageCache.cacheDirectory,
          `${cacheKey}.html`
        );
        try {
          const cachedHtml = await fs.promises.readFile(cacheFile, 'utf8');
          await saveTemplateFromFinalHtml(cachedHtml);
          let finalHtml = cachedHtml
            .split(PAGE_CACHE_MANIFEST_PLACEHOLDER)
            .join(cleanManifestJs);
          if (pageCache.cssUrlPlaceholder) {
            finalHtml = finalHtml
              .split(PAGE_CACHE_CSS_URL_PLACEHOLDER)
              .join(cssUrl || '');
          }
          await mkdirp(path.dirname(outputFile));
          await writeFileIfChanged(outputFile, finalHtml);
          return;
        } catch (error) {
          // Missing cache entries fall through to a template or fresh render.
        }
      }

      if (templateFile && cacheKey) {
        try {
          const templateHtml = await fs.promises.readFile(templateFile, 'utf8');
          const html = templateHtml
            .split(PAGE_CACHE_CSS_URL_PLACEHOLDER)
            .join(cssUrl || '');
          await mkdirp(path.dirname(outputFile));
          await writeFileIfChanged(outputFile, html);
          renderedFiles.push(outputFile);
          renderedPages.push({
            routePath: route.path,
            cacheKey,
            filePath: outputFile
          });
          return;
        } catch (error) {
          // Missing template entries fall through to a fresh render.
        }
      }

      const html = await renderHtmlPage({
        route,
        inlineJsScripts,
        css,
        appendToBody,
        spa: batfishConfig.spa
      });
      if (templateFile) {
        let templateHtml = html;
        if (renderedCssUrl) {
          const href = `href='${renderedCssUrl}'`;
          if (templateHtml.includes(href)) {
            templateHtml = templateHtml
              .split(href)
              .join(`href='${PAGE_CACHE_CSS_URL_PLACEHOLDER}'`);
          }
        }
        if (templateHtml.includes(INLINE_CSS_MARKER)) {
          await writeTemplateFile(templateFile, templateHtml);
        }
      }
      await mkdirp(path.dirname(outputFile));
      await writeFileIfChanged(outputFile, html);
      renderedFiles.push(outputFile);
      if (cacheKey) {
        renderedPages.push({
          routePath: route.path,
          cacheKey,
          filePath: outputFile
        });
      }
    };

    const routes = batfishContext.routes;
    return mapWithConcurrency(routes, DEFAULT_IO_CONCURRENCY, writePage).then(
      () => {
        renderedFiles.sort();
        renderedPages.sort((a, b) => a.routePath.localeCompare(b.routePath));
        return {
          totalPages: routes.length,
          renderedFiles,
          renderedPages
        };
      }
    );
  };
}

export default createStaticRenderPages;
