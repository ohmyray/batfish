import { createRequire } from 'node:module';
import type { BatfishConfig } from '@israyyo/batfish-types';

import crypto from 'crypto';
import os from 'os';
import path from 'path';
import chalk from 'chalk';
import fs from 'fs';
import pify from 'pify';
import isGlob from 'is-glob';
import loadGlobby from '../../shared/fs/load-globby';
import walkFiles from '../../shared/fs/walk-files';
import mapWithConcurrency, {
  DEFAULT_IO_CONCURRENCY
} from '../../shared/utils/map-with-concurrency';
import { removePath } from '../../shared/fs/remove-path';
import isAbsoluteUrl from 'is-absolute-url';
import mkdirp from 'mkdirp';
import pTry from 'p-try';
import hasha from 'hasha';
import constants from '../../shared/constants';
import postcssAbsoluteUrls from '../../config/postcss/postcss-absolute-urls';
import rethrowPostcssError from '../../shared/errors/rethrow-postcss-error';
import errorTypes from '../../shared/errors/error-types';
import getPostcssPlugins from '../../config/postcss/get-postcss-plugins';
import { minifyCss } from './minify-css';
import { isEmpty } from '../../shared/utils/helpers';

const require = createRequire(import.meta.url);

// Loading PostCSS and its source-map concatenator costs a noticeable part of
// a warm incremental build. Only require them when stylesheets actually need
// to be compiled instead of when restoring a cached CSS artifact.
function loadPostcss(): any {
  const postcssModule = require('postcss');
  return postcssModule.default || postcssModule;
}

function loadConcatWithSourcemaps(): any {
  const concatModule = require('concat-with-sourcemaps');
  return concatModule.default || concatModule;
}

const urlCache = new Map();

function getRemoteStylesheetCacheDirectory() {
  const base =
    process.env.BATFISH_CACHE_DIR || path.join(os.tmpdir(), 'batfish-cache');
  return path.join(base, 'stylesheets');
}

function getRemoteStylesheetCacheFile(url: string) {
  const hash = crypto.createHash('sha1').update(url).digest('hex');
  return path.join(getRemoteStylesheetCacheDirectory(), `${hash}.json`);
}

function getCacheControlMaxAgeMs(cacheControl: any) {
  if (typeof cacheControl !== 'string') return 0;
  if (/(?:^|,)\s*(?:no-cache|no-store)\b/i.test(cacheControl)) return 0;
  const match = /(?:^|,)\s*max-age=(\d+)/i.exec(cacheControl);
  if (!match) return 0;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) ? seconds * 1000 : 0;
}

async function readRemoteStylesheetCache(url: string): Promise<any> {
  try {
    const content = await pify(fs.readFile)(
      getRemoteStylesheetCacheFile(url),
      'utf8'
    );
    const entry = JSON.parse(content);
    if (
      entry &&
      entry.url === url &&
      typeof entry.body === 'string' &&
      entry.headers &&
      typeof entry.headers === 'object'
    ) {
      return entry;
    }
  } catch (error) {
    // Missing or unreadable cache entries are treated as cache misses.
  }
  return undefined;
}

async function writeRemoteStylesheetCache(
  url: string,
  body: string,
  headers: any
): Promise<void> {
  const cacheHeaders: Record<string, string> = {};
  ['etag', 'last-modified', 'cache-control'].forEach((name: string) => {
    if (typeof headers[name] === 'string') {
      cacheHeaders[name] = headers[name];
    }
  });
  if (Object.keys(cacheHeaders).length === 0) return;
  try {
    const cacheFile = getRemoteStylesheetCacheFile(url);
    await mkdirp(path.dirname(cacheFile));
    await pify(fs.writeFile)(
      cacheFile,
      JSON.stringify({
        url,
        body,
        headers: cacheHeaders,
        storedAt: Date.now()
      })
    );
  } catch (error) {
    // Cache writes are best-effort and must never fail the build.
  }
}

async function fetchRemoteStylesheet(
  url: string,
  cachedEntry: any
): Promise<{ body: string; headers: any }> {
  const cachedHeaders = cachedEntry ? cachedEntry.headers : {};
  const requestHeaders: Record<string, string> = {};
  if (cachedHeaders.etag) {
    requestHeaders['if-none-match'] = cachedHeaders.etag;
  }
  if (cachedHeaders['last-modified']) {
    requestHeaders['if-modified-since'] = cachedHeaders['last-modified'];
  }
  let response: any;
  try {
    // Only remote stylesheets that miss the disk cache need the HTTP client.
    const gotModule = await import('got');
    const got = gotModule.default || gotModule;
    response = await got(url, {
      headers: requestHeaders,
      throwHttpErrors: false
    });
  } catch (error) {
    throw new errorTypes.ConfigValidationError(
      `Stylesheet at ${chalk.yellow(url)} could not be downloaded.`
    );
  }
  if (response.statusCode === 304 && cachedEntry) {
    return { body: cachedEntry.body, headers: cachedHeaders };
  }
  if (
    response.statusCode !== undefined &&
    (response.statusCode < 200 || response.statusCode >= 300)
  ) {
    throw new errorTypes.ConfigValidationError(
      `Stylesheet at ${chalk.yellow(url)} could not be downloaded.`
    );
  }
  const responseHeaders = response.headers || {};
  await writeRemoteStylesheetCache(url, response.body, responseHeaders);
  return { body: response.body, headers: responseHeaders };
}

// Fetch and concatenate stylesheets, with source maps.
// Return Promise resolves with the absolute path to the written file.
function compileStylesheetsUncached(
  batfishConfig: BatfishConfig,
  // Defaults to batfishConfig.outputDirectory.
  specialCssOutputDirectory?: string,
  // Optional cache of processed local stylesheets, used by watch mode to skip
  // recompiling files that have not changed.
  localStylesheetCache?: Map<string, any>
) {
  const cssOutputDirectory =
    specialCssOutputDirectory || batfishConfig.outputDirectory;

  return pTry(() => {
    if (isEmpty(batfishConfig.stylesheets)) return;
    const postcss = loadPostcss();
    const Concat = loadConcatWithSourcemaps();
    const cssTarget = path.join(cssOutputDirectory, 'batfish-styles.css');
    const shouldEmitSourceMap =
      !batfishConfig.production || Boolean(batfishConfig.productionDevtool);
    // Lightning CSS minifies each source file before concatenation. Source-map
    // builds keep the PostCSS CSSO path so existing map composition is
    // preserved.
    const useLightningCssMinifier =
      Boolean(batfishConfig.production) && !shouldEmitSourceMap;

    // Ensure the stylesheets are concatenated in the order specified.
    // Each item will be an object with locator, css, and map properties.
    // After all are accumulated, we'll concatenate them together in that order.
    const stylesheetContents: any[] = [];

    // Get a CSS from a URL and insert it into stylesheetContents
    // at the specified index.
    const getStylesheetFromUrl = async (url: string, index: number) => {
      const cached = urlCache.get(url);
      if (cached) {
        stylesheetContents[index] = cached;
        return;
      }

      const diskEntry = await readRemoteStylesheetCache(url);
      let response: { body: string; headers: any };
      const maxAgeMs = diskEntry
        ? getCacheControlMaxAgeMs(diskEntry.headers['cache-control'])
        : 0;
      const diskEntryIsFresh =
        diskEntry &&
        maxAgeMs > 0 &&
        typeof diskEntry.storedAt === 'number' &&
        Date.now() - diskEntry.storedAt < maxAgeMs;

      if (diskEntryIsFresh) {
        response = { body: diskEntry.body, headers: diskEntry.headers };
      } else {
        response = await fetchRemoteStylesheet(url, diskEntry);
      }

      const result = await postcss()
        // Make all the URLs in the stylesheet absolute so the new local
        // stylesheet can fetch assets like fonts and images.
        .use(postcssAbsoluteUrls({ stylesheetUrl: url }))
        .process(response.body, { from: url, to: cssTarget })
        .catch(rethrowPostcssError);

      const contentsItem = {
        locator: url,
        css: result.css,
        map: undefined
      };
      urlCache.set(url, contentsItem);
      stylesheetContents[index] = contentsItem;
    };

    const processSingleStylesheetFromFs = (filename: string) => {
      const cacheKey = `${cssOutputDirectory}|${filename}`;
      return pify(fs.stat)(filename).then((stat: any) => {
        if (localStylesheetCache) {
          const cached = localStylesheetCache.get(cacheKey);
          if (
            cached &&
            cached.mtimeMs === stat.mtimeMs &&
            cached.size === stat.size
          ) {
            return cached.result;
          }
        }
        return pify(fs.readFile)(filename, 'utf8').then((css: string) => {
          return postcss(
            getPostcssPlugins(batfishConfig, {
              minify: !useLightningCssMinifier
            })
          )
            .process(css, {
              from: filename,
              to: cssTarget,
              map: shouldEmitSourceMap
                ? {
                    inline: false,
                    sourcesContent: true,
                    annotation: false
                  }
                : false
            })
            .catch(rethrowPostcssError)
            .then(async (result: any) => {
              const stylesheetResult = {
                locator: filename,
                css: useLightningCssMinifier
                  ? await minifyCss(result.css, filename)
                  : result.css,
                map: result.map ? result.map.toString() : undefined
              };
              if (localStylesheetCache) {
                localStylesheetCache.set(cacheKey, {
                  mtimeMs: stat.mtimeMs,
                  size: stat.size,
                  result: stylesheetResult
                });
              }
              return stylesheetResult;
            });
        });
      });
    };

    // input could be a filename or a glob or an array of those.
    // Get the CSS from each file and insert it into stylesheetContents
    // at the specified index. If input is array, that item in stylesheetContents
    // will be an array.
    const getStylesheetFromFs = (input: any, index: number) => {
      const normalizeGlob = (g: any) =>
        typeof g === 'string' ? g.replace(/\\/g, '/') : g;
      const glob = Array.isArray(input)
        ? input.map(normalizeGlob)
        : normalizeGlob(input);
      const literalCandidates: any[] = Array.isArray(glob) ? glob : [glob];
      const canReadDirectly =
        literalCandidates.length > 0 &&
        literalCandidates.every(
          (candidate: any) =>
            typeof candidate === 'string' &&
            !isGlob(candidate) &&
            path.isAbsolute(candidate) &&
            fs.existsSync(candidate) &&
            fs.statSync(candidate).isFile()
        );
      const resolveFiles: Promise<string[]> = canReadDirectly
        ? Promise.resolve(literalCandidates)
        : loadGlobby()(glob, { absolute: true });
      return resolveFiles
        .then((filenames: string[]) => {
          return Promise.all(filenames.map(processSingleStylesheetFromFs));
        })
        .then((contents: any) => {
          stylesheetContents[index] = contents;
        });
    };

    // Runs after stylesheetContents has been populated. Concatenates the CSS
    // in that order, with source maps. Outputs new CSS and and a new source map.
    const concatStylesheetContents = () => {
      const concatenator = new Concat(
        shouldEmitSourceMap,
        path.join(cssOutputDirectory, constants.BATFISH_CSS_BASENAME),
        '\n'
      );
      // Since items in stylesheets can be an array (fancy glob),
      // we need to be recursive here.
      const addItems = (list: any) => {
        list.forEach((item: any) => {
          if (Array.isArray(item)) return addItems(item);
          concatenator.add(item.locator, item.css, item.map);
        });
      };
      addItems(stylesheetContents);
      return {
        css: concatenator.content,
        map: concatenator.sourceMap
      };
    };

    let cssFilePath: string;
    return Promise.all(
      batfishConfig.stylesheets.map((locator: any, index: number) => {
        if (!Array.isArray(locator) && isAbsoluteUrl(locator)) {
          return getStylesheetFromUrl(locator, index);
        }
        return getStylesheetFromFs(locator, index);
      })
    )
      .then(() => mkdirp(cssOutputDirectory))
      .then(() => {
        const concatenated = concatStylesheetContents();

        const finalCss = concatenated.css;
        const finalMap = concatenated.map;

        // Add a md5 hash to the filename for production.
        let basename: string = constants.BATFISH_CSS_BASENAME;
        if (batfishConfig.production) {
          const hash = hasha(finalCss, { algorithm: 'md5' });
          basename = basename.replace(/\.css$/, `-${hash}.css`);
        }

        const finalCssWithSourcemapAnnotation = shouldEmitSourceMap
          ? `${finalCss}/*# sourceMappingURL=${basename}.map */`
          : finalCss;
        cssFilePath = path.join(cssOutputDirectory, basename);
        const mapFilePath = `${cssFilePath}.map`;
        const writes = [
          pify(fs.writeFile)(cssFilePath, finalCssWithSourcemapAnnotation)
        ];
        if (shouldEmitSourceMap && finalMap) {
          writes.push(pify(fs.writeFile)(mapFilePath, finalMap));
        }
        return Promise.all(writes).then(() => cssFilePath);
      });
  });
}

const CSS_CACHE_VERSION = 'v2';
const CSS_OUTPUT_BASENAME_PATTERN = /^batfish-styles(?:-[a-f0-9]+)?\.css$/;

function collectLiteralStylesheetFiles(
  value: unknown,
  files: string[]
): boolean {
  if (typeof value === 'string') {
    const normalized = value.replace(/\\/g, '/');
    if (!path.isAbsolute(normalized) || isGlob(normalized)) return false;
    try {
      if (!fs.statSync(normalized).isFile()) return false;
    } catch (error) {
      return false;
    }
    files.push(normalized);
    return true;
  }
  if (Array.isArray(value)) {
    return value.every((item) => collectLiteralStylesheetFiles(item, files));
  }
  return false;
}

function canUseCssBuildCache(
  batfishConfig: BatfishConfig,
  localStylesheetCache?: Map<string, any>
): boolean {
  if (
    !batfishConfig.incremental ||
    !batfishConfig.temporaryDirectory ||
    localStylesheetCache ||
    isEmpty(batfishConfig.stylesheets)
  ) {
    return false;
  }
  const plugins = batfishConfig.postcssPlugins;
  if (!Array.isArray(plugins) || plugins.length !== 1) return false;
  const plugin = plugins[0];
  if (!plugin || typeof plugin !== 'object') return false;
  return (
    (plugin as { postcssPlugin?: string }).postcssPlugin === 'autoprefixer'
  );
}

function computeCssCacheKey(
  batfishConfig: BatfishConfig,
  files: string[]
): string | undefined {
  const stylesheets: [string, string][] = [];
  for (const file of files) {
    const content = fs.readFileSync(file);
    // Referenced assets and imports can change without editing the CSS file,
    // so leave those builds on the regular compiler path.
    if (/(?:url\s*\(|@import\b)/i.test(content.toString('utf8'))) {
      return undefined;
    }
    stylesheets.push([
      file,
      crypto.createHash('sha256').update(content).digest('hex')
    ]);
  }
  const payload = {
    version: CSS_CACHE_VERSION,
    production: batfishConfig.production,
    productionDevtool: batfishConfig.productionDevtool,
    siteBasePath: batfishConfig.siteBasePath,
    publicAssetsPath: batfishConfig.publicAssetsPath,
    browserslist: batfishConfig.browserslist,
    devBrowserslist: batfishConfig.devBrowserslist,
    stylesheets
  };
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
}

function getCssCacheRoot(batfishConfig: BatfishConfig): string {
  return path.join(
    batfishConfig.temporaryDirectory,
    'css-cache',
    CSS_CACHE_VERSION
  );
}

async function copyDirectoryFiles(
  sourceDirectory: string,
  destinationDirectory: string
): Promise<void> {
  const files = await walkFiles(sourceDirectory);
  await mapWithConcurrency(
    files,
    DEFAULT_IO_CONCURRENCY,
    async (relativePath) => {
      const destination = path.join(destinationDirectory, relativePath);
      await fs.promises.mkdir(path.dirname(destination), { recursive: true });
      await fs.promises.copyFile(
        path.join(sourceDirectory, relativePath),
        destination
      );
    }
  );
}

async function restoreCssCache(
  cacheDirectory: string,
  outputDirectory: string
): Promise<string | undefined> {
  if (!fs.existsSync(cacheDirectory)) return undefined;
  const files = await walkFiles(cacheDirectory);
  const cssFile = files.find(
    (file) => !file.includes('/') && CSS_OUTPUT_BASENAME_PATTERN.test(file)
  );
  if (!cssFile) return undefined;
  await copyDirectoryFiles(cacheDirectory, outputDirectory);
  return path.join(outputDirectory, cssFile);
}

async function saveCssCache(
  sourceDirectory: string,
  cacheDirectory: string
): Promise<void> {
  await fs.promises.rm(cacheDirectory, { recursive: true, force: true });
  await copyDirectoryFiles(sourceDirectory, cacheDirectory);
  const cacheRoot = path.dirname(cacheDirectory);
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
    await Promise.all(
      withTimes.slice(2).map((entry) =>
        fs.promises.rm(path.join(cacheRoot, entry.name), {
          recursive: true,
          force: true
        })
      )
    );
  }
}

function compileStylesheets(
  batfishConfig: BatfishConfig,
  specialCssOutputDirectory?: string,
  localStylesheetCache?: Map<string, any>
) {
  if (!canUseCssBuildCache(batfishConfig, localStylesheetCache)) {
    return compileStylesheetsUncached(
      batfishConfig,
      specialCssOutputDirectory,
      localStylesheetCache
    );
  }
  const literalFiles: string[] = [];
  if (!collectLiteralStylesheetFiles(batfishConfig.stylesheets, literalFiles)) {
    return compileStylesheetsUncached(
      batfishConfig,
      specialCssOutputDirectory,
      localStylesheetCache
    );
  }
  const cacheKey = computeCssCacheKey(batfishConfig, literalFiles);
  if (!cacheKey) {
    return compileStylesheetsUncached(
      batfishConfig,
      specialCssOutputDirectory,
      localStylesheetCache
    );
  }
  const outputDirectory =
    specialCssOutputDirectory || batfishConfig.outputDirectory;
  const cacheDirectory = path.join(getCssCacheRoot(batfishConfig), cacheKey);
  return restoreCssCache(cacheDirectory, outputDirectory).then(
    (restoredCssPath) => {
      if (restoredCssPath) return restoredCssPath;
      const stagingDirectory = path.join(
        batfishConfig.temporaryDirectory,
        'css-cache-staging'
      );
      const cleanup = () => removePath(stagingDirectory);
      return cleanup()
        .then(() => compileStylesheetsUncached(batfishConfig, stagingDirectory))
        .then((stagingCssPath) => {
          if (!stagingCssPath) return undefined;
          return copyDirectoryFiles(stagingDirectory, outputDirectory)
            .then(() => saveCssCache(stagingDirectory, cacheDirectory))
            .then(() =>
              path.join(
                outputDirectory,
                path.relative(stagingDirectory, stagingCssPath)
              )
            );
        })
        .then(
          (result) => cleanup().then(() => result),
          (error) => cleanup().then(() => Promise.reject(error))
        );
    }
  );
}

compileStylesheets._clearUrlCache = () => {
  urlCache.clear();
};

export default compileStylesheets;
