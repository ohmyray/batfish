import type { BatfishConfig } from '@israyyo/batfish-types';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { hashStable } from '../../shared/utils/stable-hash';
import { getFrameworkCompilerFingerprint } from '../../config/framework-compiler';
import { hasVueSfcStylesheets } from '../css/vue-sfc-styles';
import { getWebpackPersistentCacheFingerprint } from '../../webpack/cache/persistent-cache-fingerprint';
import { getConfigEnvFingerprint } from '../../config/env-fingerprint';
import type { BatfishRouteManifestEntry } from '../pages/route-manifest';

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
  const styles = batfishConfig.styles;
  const hasStyles =
    (Array.isArray(styles) && styles.length > 0) ||
    hasVueSfcStylesheets(batfishConfig);
  const shouldInlineCss =
    Boolean(batfishConfig.production) &&
    Boolean(batfishConfig.inlineCss) &&
    hasStyles;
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

export function getCacheRoot(batfishConfig: BatfishConfig): string {
  return path.join(batfishConfig.cacheDir, CACHE_DIRECTORY, CACHE_VERSION);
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
    outDir: path.resolve(batfishConfig.outDir),
    base: batfishConfig.base,
    assetsDir: batfishConfig.assetsDir,
    production: batfishConfig.production,
    spa: batfishConfig.spa,
    inlineCss: batfishConfig.inlineCss,
    inlineJs,
    cssFilename: input.cssFilename ? path.basename(input.cssFilename) : '',
    cssHash,
    envFingerprint: getConfigEnvFingerprint(batfishConfig),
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
    runtimeFingerprint: `${getWebpackPersistentCacheFingerprint()}-${getConfigEnvFingerprint(
      batfishConfig
    )}-${getFrameworkCompilerFingerprint(batfishConfig)}`,
    config: batfishConfig,
    outDir: path.resolve(batfishConfig.outDir),
    base: batfishConfig.base,
    assetsDir: batfishConfig.assetsDir,
    production: batfishConfig.production,
    spa: batfishConfig.spa,
    inlineCss: batfishConfig.inlineCss,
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
