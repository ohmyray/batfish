import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import os from 'os';
import path from 'path';
import postcss from 'postcss';
import mapWithConcurrency, {
  DEFAULT_IO_CONCURRENCY
} from '../../shared/utils/map-with-concurrency';
import { createCssHtmlFilter } from '../../config/postcss/postcss-html-filter';
import { shouldUseInProcessInlineCss } from '../css/inline-css-budget';
import { inlineCssHtml } from '../css/inline-css-page';
import {
  getCachedPageOutputFilePath,
  PAGE_CACHE_CSS_URL_PLACEHOLDER,
  PAGE_CACHE_MANIFEST_PLACEHOLDER,
  restoreTemplatePages,
  writePageCacheFile
} from '../cache/html-cache';
import type { RenderedPageCacheEntry } from '../cache/html-cache';
import type { BatfishRouteManifestEntry } from '../pages/route-manifest';

export interface InlineTemplatePagesOptions {
  batfishConfig: BatfishConfig;
  templateCacheDirectory: string;
  templateRouteKeys: Record<string, string>;
  cacheDirectory: string;
  routeKeys: Record<string, string>;
  routes: BatfishRouteManifestEntry[];
  cssPath?: string;
  cssUrl?: string;
  cssUrlPlaceholder?: boolean;
  manifestJs: string;
  minified: boolean;
}

export interface InlineTemplatePagesResult {
  totalPages: number;
  renderedFiles: string[];
  renderedPages: RenderedPageCacheEntry[];
  inlineCssApplied: boolean;
}

// For template-cache hits on small sites, read each template once, inline
// CSS in memory, write the page cache entry and final output HTML directly.
// This replaces the restore -> inline -> finalize passes with a single pass.
export async function inlineTemplatePages(
  options: InlineTemplatePagesOptions
): Promise<InlineTemplatePagesResult> {
  const {
    batfishConfig,
    templateCacheDirectory,
    templateRouteKeys,
    cacheDirectory,
    routeKeys,
    routes,
    cssPath,
    cssUrl,
    cssUrlPlaceholder = false,
    manifestJs,
    minified
  } = options;

  const fallback = async (): Promise<InlineTemplatePagesResult> => {
    const result = await restoreTemplatePages({
      batfishConfig,
      templateCacheDirectory,
      templateRouteKeys,
      routeKeys,
      routes,
      cssUrl
    });
    return { ...result, inlineCssApplied: false };
  };

  if (!cssPath) return fallback();
  const cssContent = await fs.promises.readFile(cssPath, 'utf8');
  if (
    !shouldUseInProcessInlineCss(
      routes.length,
      cssContent.length,
      os.cpus().length
    )
  ) {
    return fallback();
  }

  const cssRoot = postcss.parse(cssContent, { from: cssPath });
  const filterCss = createCssHtmlFilter(cssRoot, { cssPath });
  const renderedFiles: string[] = [];
  const renderedPages: RenderedPageCacheEntry[] = [];
  await mapWithConcurrency(routes, DEFAULT_IO_CONCURRENCY, async (route) => {
    const templateKey = templateRouteKeys[route.path];
    const cacheKey = routeKeys[route.path];
    if (!templateKey || !cacheKey) {
      throw new Error(`Missing page template key for route: ${route.path}`);
    }
    const templateFile = path.join(
      templateCacheDirectory,
      `${templateKey}.html`
    );
    const templateHtml = await fs.promises.readFile(templateFile, 'utf8');
    const htmlWithCssUrl = templateHtml
      .split(PAGE_CACHE_CSS_URL_PLACEHOLDER)
      .join(cssUrl || '');
    const htmlWithCss = await inlineCssHtml(
      htmlWithCssUrl,
      cssPath,
      filterCss,
      minified
    );
    const hasManifestPlaceholder = htmlWithCss.includes(
      PAGE_CACHE_MANIFEST_PLACEHOLDER
    );
    const hasCssUrlPlaceholder = Boolean(
      cssUrlPlaceholder && htmlWithCss.includes(PAGE_CACHE_CSS_URL_PLACEHOLDER)
    );
    if (hasManifestPlaceholder || hasCssUrlPlaceholder) {
      await writePageCacheFile(cacheDirectory, cacheKey, htmlWithCss);
    }
    let finalHtml = htmlWithCss;
    if (hasManifestPlaceholder) {
      finalHtml = finalHtml
        .split(PAGE_CACHE_MANIFEST_PLACEHOLDER)
        .join(manifestJs);
    }
    if (hasCssUrlPlaceholder) {
      finalHtml = finalHtml
        .split(PAGE_CACHE_CSS_URL_PLACEHOLDER)
        .join(cssUrl || '');
    }
    const outputFile = getCachedPageOutputFilePath(route, batfishConfig);
    await fs.promises.mkdir(path.dirname(outputFile), { recursive: true });
    await fs.promises.writeFile(outputFile, finalHtml);
    renderedFiles.push(outputFile);
    renderedPages.push({
      routePath: route.path,
      cacheKey,
      filePath: outputFile
    });
  });
  renderedFiles.sort();
  renderedPages.sort((a, b) => a.routePath.localeCompare(b.routePath));
  return {
    totalPages: routes.length,
    renderedFiles,
    renderedPages,
    inlineCssApplied: true
  };
}

export default inlineTemplatePages;
