import type { BatfishConfig } from '@israyyo/batfish-types';

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import walkFiles from '../../shared/fs/walk-files';
import mapWithConcurrency, {
  DEFAULT_IO_CONCURRENCY
} from '../../shared/utils/map-with-concurrency';
import { hashStable } from '../../shared/utils/stable-hash';
import constants from '../../shared/constants';
import { getWebpackPersistentCacheFingerprint } from '../../webpack/cache/persistent-cache-fingerprint';
import { readRouteManifest } from '../pages/route-manifest';
import type { BatfishRouteManifestEntry } from '../pages/route-manifest';
import writeFileIfChanged from '../../shared/fs/write-file-if-changed';

export { readRouteManifest };

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const CACHE_VERSION = 'v3';
const CACHE_DIRECTORY = 'html-cache';

// The runtime manifest contains the filename hash for every async chunk, so a
// change to one page changes the manifest script for every page. Page cache
// entries keep this placeholder instead of the concrete manifest and inject
// the current manifest whenever a cached page is restored or saved.
export const PAGE_CACHE_MANIFEST_PLACEHOLDER =
  '/*__BATFISH_PAGE_CACHE_MANIFEST__*/';

// When CSS stays an external file, its URL changes on every content edit in
// production. Cached pages keep this placeholder so CSS-only edits can reuse
// every rendered page and simply inject the new stylesheet URL.
export const PAGE_CACHE_CSS_URL_PLACEHOLDER = '__BATFISH_PAGE_CACHE_CSS_URL__';

export function shouldUsePageCacheCssUrlPlaceholder(
  batfishConfig: BatfishConfig,
  cssFilename?: string
): boolean {
  if (!cssFilename) return false;
  const stylesheets = batfishConfig.stylesheets;
  const shouldInlineCss =
    Boolean(batfishConfig.production) &&
    Boolean(batfishConfig.staticHtmlInlineDeferCss) &&
    Array.isArray(stylesheets) &&
    stylesheets.length > 0;
  return !shouldInlineCss;
}

export interface HtmlCacheKeyInput {
  clientHash?: string;
  staticHash?: string;
  assets?: unknown;
  cssFilename?: string;
}

export interface PageCacheKeyInput {
  assets?: any;
  clientChunkHashes?: Record<string, string>;
  cssFilename?: string;
  cssUrlPlaceholder?: boolean;
  routes: BatfishRouteManifestEntry[];
}

export interface RenderedPageCacheEntry {
  routePath: string;
  cacheKey?: string;
  filePath: string;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, canonicalize(record[key])])
    );
  }
  return value;
}

function hashFileContents(filePaths: string[]): string[] {
  return filePaths.map((filePath) => {
    try {
      return `${filePath}:${crypto
        .createHash('sha256')
        .update(fs.readFileSync(filePath))
        .digest('hex')}`;
    } catch {
      return `${filePath}:missing`;
    }
  });
}

function getCacheRoot(batfishConfig: BatfishConfig): string {
  return path.join(
    batfishConfig.temporaryDirectory,
    CACHE_DIRECTORY,
    CACHE_VERSION
  );
}

function getPackageVersion(): string {
  try {
    return JSON.parse(
      fs.readFileSync(
        path.join(currentDirectory, '../../../package.json'),
        'utf8'
      )
    ).version;
  } catch (error) {
    return 'unknown';
  }
}

export function computeHtmlCacheKey(
  batfishConfig: BatfishConfig,
  input: HtmlCacheKeyInput
): string {
  let cssHash = '';
  if (input.cssFilename) {
    try {
      cssHash = crypto
        .createHash('sha256')
        .update(fs.readFileSync(input.cssFilename))
        .digest('hex');
    } catch {
      cssHash = 'missing';
    }
  }
  const inlineJs = (batfishConfig.inlineJs || []).map((entry) => ({
    filename: entry.filename,
    uglify: entry.uglify,
    contents: hashFileContents([entry.filename])
  }));
  const payload = {
    version: CACHE_VERSION,
    outputDirectory: path.resolve(batfishConfig.outputDirectory),
    siteBasePath: batfishConfig.siteBasePath,
    publicAssetsPath: batfishConfig.publicAssetsPath,
    production: batfishConfig.production,
    spa: batfishConfig.spa,
    staticHtmlInlineDeferCss: batfishConfig.staticHtmlInlineDeferCss,
    inlineJs,
    cssFilename: input.cssFilename ? path.basename(input.cssFilename) : '',
    cssHash,
    assets: input.assets || null,
    clientHash: input.clientHash || '',
    staticHash: input.staticHash || ''
  };
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(canonicalize(payload)))
    .digest('hex');
}

export function getPageCacheDirectory(batfishConfig: BatfishConfig): string {
  return path.join(getCacheRoot(batfishConfig), 'pages');
}

export function getPageTemplateCacheDirectory(
  batfishConfig: BatfishConfig
): string {
  return path.join(getCacheRoot(batfishConfig), 'templates');
}

export interface PageTemplateCacheOptions {
  cacheDirectory: string;
  routeKeys: Record<string, string>;
}

// Convert a finalized inline-CSS page back to the pre-inline template form:
// replace the injected stylesheet with the inline CSS marker and put the CSS
// URL placeholder back into the deferred stylesheet loader.
export function convertFinalHtmlToTemplate(
  html: string,
  cssUrl?: string
): string | undefined {
  const styleStart = html.indexOf('<style>');
  const styleEnd = html.indexOf('</style>', styleStart + 7);
  if (styleStart === -1 || styleEnd === -1) return undefined;
  let templateHtml =
    html.slice(0, styleStart) +
    constants.INLINE_CSS_MARKER +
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

// Compute a stable cache key for each route. Shared assets (app/vendor),
// CSS, inline scripts, and configuration form the shared prefix; the route's
// own client chunk hash is the only per-page input that changes when a single
// page's content changes. The runtime manifest is intentionally excluded: it
// embeds every chunk hash and is injected into HTML separately.
export function computePageCacheKeys(
  batfishConfig: BatfishConfig,
  input: PageCacheKeyInput
): Record<string, string> {
  const routes = input.routes || [];
  if (routes.length === 0) return {};
  const chunkHashes = input.clientChunkHashes || {};
  const hasChunkHashes = routes.some((route) =>
    Boolean(route.chunkName && chunkHashes[route.chunkName])
  );
  if (!hasChunkHashes) return {};

  const assets =
    input.assets && typeof input.assets === 'object' ? input.assets : {};
  const routeChunkNames = new Set(
    routes.map((route) => route.chunkName).filter(Boolean)
  );
  const globalAssets: Record<string, unknown> = {};
  Object.keys(assets).forEach((key) => {
    if (key === 'manifest' || routeChunkNames.has(key)) return;
    globalAssets[key] = assets[key];
  });

  let cssHash = '';
  if (input.cssFilename) {
    try {
      cssHash = crypto
        .createHash('sha256')
        .update(fs.readFileSync(input.cssFilename))
        .digest('hex');
    } catch (error) {
      cssHash = 'missing';
    }
  }
  const inlineJs = (batfishConfig.inlineJs || []).map((entry) => ({
    filename: entry.filename,
    uglify: entry.uglify,
    contents: hashFileContents([entry.filename])
  }));
  const cssUrlPlaceholder = Boolean(input.cssUrlPlaceholder);
  const sharedKey = hashStable({
    version: CACHE_VERSION,
    packageVersion: getPackageVersion(),
    runtimeFingerprint: getWebpackPersistentCacheFingerprint(),
    config: batfishConfig,
    outputDirectory: path.resolve(batfishConfig.outputDirectory),
    siteBasePath: batfishConfig.siteBasePath,
    publicAssetsPath: batfishConfig.publicAssetsPath,
    production: batfishConfig.production,
    spa: batfishConfig.spa,
    staticHtmlInlineDeferCss: batfishConfig.staticHtmlInlineDeferCss,
    inlineJs,
    cssUrlPlaceholder,
    ...(cssUrlPlaceholder
      ? {}
      : {
          cssFilename: input.cssFilename
            ? path.basename(input.cssFilename)
            : '',
          cssHash
        }),
    globalAssets
  });

  const routeKeys: Record<string, string> = {};
  routes.forEach((route) => {
    const chunkHash = route.chunkName
      ? chunkHashes[route.chunkName]
      : undefined;
    if (!chunkHash) return;
    routeKeys[route.path] = hashStable({
      sharedKey,
      path: route.path,
      is404: Boolean(route.is404),
      chunkName: route.chunkName,
      chunkHash,
      chunkAssets: assets[route.chunkName] || null
    });
  });
  return routeKeys;
}

export async function prunePageCache(
  cacheDirectory: string,
  routeKeys: Record<string, string>
): Promise<void> {
  const liveFileNames = new Set(
    Object.keys(routeKeys)
      .map((routePath) => routeKeys[routePath])
      .filter(Boolean)
      .map((key) => `${key}.html`)
  );
  if (liveFileNames.size === 0) return;
  try {
    const entries = await fs.promises.readdir(cacheDirectory, {
      withFileTypes: true
    });
    const staleFiles = entries
      .filter(
        (entry) =>
          entry.isFile() &&
          entry.name.endsWith('.html') &&
          !liveFileNames.has(entry.name)
      )
      .map((entry) => entry.name);
    await mapWithConcurrency(staleFiles, DEFAULT_IO_CONCURRENCY, (name) =>
      fs.promises.rm(path.join(cacheDirectory, name), {
        force: true
      })
    );
  } catch (error) {
    // A missing cache directory simply means there is nothing to prune.
  }
}

export async function writePageCacheFile(
  cacheDirectory: string,
  cacheKey: string,
  content: string
): Promise<void> {
  await fs.promises.mkdir(cacheDirectory, { recursive: true });
  const destination = path.join(cacheDirectory, `${cacheKey}.html`);
  const temporary = `${destination}.${process.pid}.${Math.random()
    .toString(36)
    .slice(2)}.tmp`;
  try {
    await fs.promises.writeFile(temporary, content);
    await fs.promises.rename(temporary, destination);
  } catch (error) {
    await fs.promises.rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}

// Rendered pages still contain the manifest placeholder so the same HTML can
// be stored in the page cache before the concrete manifest is injected into
// the final output file.
export async function finalizeRenderedHtml(options: {
  cacheDirectory?: string;
  entries?: RenderedPageCacheEntry[];
  renderedFiles?: string[];
  manifestJs: string;
  cssUrl?: string;
  cssUrlPlaceholder?: boolean;
}): Promise<void> {
  const {
    cacheDirectory,
    entries = [],
    renderedFiles = [],
    manifestJs,
    cssUrl,
    cssUrlPlaceholder = false
  } = options;
  const filesToProcess =
    renderedFiles.length > 0
      ? renderedFiles
      : entries.map((entry) => entry.filePath);
  const entryByFile = new Map(
    entries.map((entry) => [path.resolve(entry.filePath), entry])
  );
  const uniqueFiles = Array.from(
    new Set(filesToProcess.map((file) => path.resolve(file)))
  );
  await mapWithConcurrency(
    uniqueFiles,
    DEFAULT_IO_CONCURRENCY,
    async (filePath) => {
      const html = await fs.promises.readFile(filePath, 'utf8');
      const hasManifestPlaceholder = html.includes(
        PAGE_CACHE_MANIFEST_PLACEHOLDER
      );
      const hasCssUrlPlaceholder =
        cssUrlPlaceholder && html.includes(PAGE_CACHE_CSS_URL_PLACEHOLDER);
      const entry = entryByFile.get(filePath);
      if (
        cacheDirectory &&
        entry &&
        entry.cacheKey &&
        (hasManifestPlaceholder || hasCssUrlPlaceholder)
      ) {
        await writePageCacheFile(cacheDirectory, entry.cacheKey, html);
      }
      let finalHtml = html;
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
      if (finalHtml !== html) {
        await fs.promises.writeFile(filePath, finalHtml);
      }
    }
  );
}

export function getCachedPageOutputFilePath(
  route: Pick<BatfishRouteManifestEntry, 'path' | 'is404'>,
  batfishConfig: BatfishConfig
): string {
  if (route.is404) {
    return path.join(batfishConfig.outputDirectory, '404.html');
  }
  const baseRelativePath =
    route.path === batfishConfig.siteBasePath
      ? '/'
      : route.path.slice(batfishConfig.siteBasePath.length);
  return path.join(
    batfishConfig.outputDirectory,
    baseRelativePath,
    'index.html'
  );
}

export async function isPageCacheComplete(
  cacheDirectory: string,
  routeKeys: Record<string, string>,
  routes: BatfishRouteManifestEntry[]
): Promise<boolean> {
  if (routes.length === 0) return false;
  const checks = await mapWithConcurrency(
    routes,
    DEFAULT_IO_CONCURRENCY,
    async (route) => {
      const cacheKey = routeKeys[route.path];
      if (!cacheKey) return false;
      try {
        await fs.promises.access(path.join(cacheDirectory, `${cacheKey}.html`));
        return true;
      } catch (error) {
        return false;
      }
    }
  );
  return checks.every(Boolean);
}

// Restore every page from the page cache without loading the compiled
// static-render-pages bundle. Only call this after isPageCacheComplete()
// confirmed that each route has a cache entry.
export async function restoreCachedPages(options: {
  batfishConfig: BatfishConfig;
  cacheDirectory: string;
  routeKeys: Record<string, string>;
  routes: BatfishRouteManifestEntry[];
  manifestJs: string;
  cssUrl?: string;
  cssUrlPlaceholder?: boolean;
  templateCache?: PageTemplateCacheOptions;
}): Promise<{
  totalPages: number;
  renderedFiles: string[];
  renderedPages: RenderedPageCacheEntry[];
}> {
  const {
    batfishConfig,
    cacheDirectory,
    routeKeys,
    routes,
    manifestJs,
    cssUrl,
    cssUrlPlaceholder = false,
    templateCache
  } = options;
  await mapWithConcurrency(routes, DEFAULT_IO_CONCURRENCY, async (route) => {
    const cacheKey = routeKeys[route.path];
    if (!cacheKey) {
      throw new Error(`Missing page cache key for route: ${route.path}`);
    }
    const cacheFile = path.join(cacheDirectory, `${cacheKey}.html`);
    const cachedHtml = await fs.promises.readFile(cacheFile, 'utf8');
    if (templateCache) {
      const templateKey = templateCache.routeKeys[route.path];
      if (templateKey) {
        const templateFile = path.join(
          templateCache.cacheDirectory,
          `${templateKey}.html`
        );
        try {
          await fs.promises.access(templateFile);
        } catch (error) {
          const templateHtml = convertFinalHtmlToTemplate(cachedHtml, cssUrl);
          if (templateHtml !== undefined) {
            await writePageCacheFile(
              templateCache.cacheDirectory,
              templateKey,
              templateHtml
            );
          }
        }
      }
    }
    let finalHtml = cachedHtml
      .split(PAGE_CACHE_MANIFEST_PLACEHOLDER)
      .join(manifestJs);
    if (cssUrlPlaceholder) {
      finalHtml = finalHtml
        .split(PAGE_CACHE_CSS_URL_PLACEHOLDER)
        .join(cssUrl || '');
    }
    const outputFile = getCachedPageOutputFilePath(route, batfishConfig);
    await fs.promises.mkdir(path.dirname(outputFile), { recursive: true });
    await writeFileIfChanged(outputFile, finalHtml);
  });
  return {
    totalPages: routes.length,
    renderedFiles: [],
    renderedPages: []
  };
}

// Restore pages from the pre-inline template cache. The returned HTML still
// contains the manifest placeholder and inline CSS marker so the normal
// inline + finalize steps produce a fresh final page cache entry.
export async function restoreTemplatePages(options: {
  batfishConfig: BatfishConfig;
  templateCacheDirectory: string;
  templateRouteKeys: Record<string, string>;
  routeKeys: Record<string, string>;
  routes: BatfishRouteManifestEntry[];
  cssUrl?: string;
}): Promise<{
  totalPages: number;
  renderedFiles: string[];
  renderedPages: RenderedPageCacheEntry[];
}> {
  const {
    batfishConfig,
    templateCacheDirectory,
    templateRouteKeys,
    routeKeys,
    routes,
    cssUrl
  } = options;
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
    const html = templateHtml
      .split(PAGE_CACHE_CSS_URL_PLACEHOLDER)
      .join(cssUrl || '');
    const outputFile = getCachedPageOutputFilePath(route, batfishConfig);
    await fs.promises.mkdir(path.dirname(outputFile), { recursive: true });
    await writeFileIfChanged(outputFile, html);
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
    renderedPages
  };
}

async function copyHtmlFiles(
  sourceDirectory: string,
  destinationDirectory: string,
  files: string[]
): Promise<void> {
  await mapWithConcurrency(
    files,
    DEFAULT_IO_CONCURRENCY,
    async (relativePath) => {
      const source = path.join(sourceDirectory, relativePath);
      const destination = path.join(destinationDirectory, relativePath);
      await fs.promises.mkdir(path.dirname(destination), { recursive: true });
      await fs.promises.copyFile(source, destination);
    }
  );
}

export async function restoreHtmlCache(
  batfishConfig: BatfishConfig,
  key: string
): Promise<boolean> {
  const cacheDirectory = path.join(getCacheRoot(batfishConfig), key);
  if (!fs.existsSync(cacheDirectory)) return false;
  const htmlFiles = await walkFiles(cacheDirectory, {
    filter: ({ relativePath }) => relativePath.endsWith('.html')
  });
  if (htmlFiles.length === 0) return false;
  await copyHtmlFiles(cacheDirectory, batfishConfig.outputDirectory, htmlFiles);
  return true;
}

export async function saveHtmlCache(
  batfishConfig: BatfishConfig,
  key: string
): Promise<void> {
  const htmlFiles = await walkFiles(batfishConfig.outputDirectory, {
    filter: ({ relativePath }) => relativePath.endsWith('.html')
  });
  if (htmlFiles.length === 0) return;
  const cacheRoot = getCacheRoot(batfishConfig);
  const cacheDirectory = path.join(cacheRoot, key);
  await fs.promises.rm(cacheDirectory, { recursive: true, force: true });
  await copyHtmlFiles(batfishConfig.outputDirectory, cacheDirectory, htmlFiles);
  // Keep only the two most recent cache entries so stale HTML never grows
  // without bound.
  const entries = await fs.promises.readdir(cacheRoot, {
    withFileTypes: true
  });
  const directories = entries.filter((entry) => entry.isDirectory());
  if (directories.length > 2) {
    const withTimes = await Promise.all(
      directories.map(async (entry) => {
        const directoryPath = path.join(cacheRoot, entry.name);
        const stat = await fs.promises.stat(directoryPath);
        return { name: entry.name, mtimeMs: stat.mtimeMs };
      })
    );
    withTimes.sort((a, b) => b.mtimeMs - a.mtimeMs);
    await mapWithConcurrency(
      withTimes.slice(2),
      DEFAULT_IO_CONCURRENCY,
      (entry) =>
        fs.promises.rm(path.join(cacheRoot, entry.name), {
          recursive: true,
          force: true
        })
    );
  }
}
