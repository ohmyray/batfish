'use strict';

import crypto from 'crypto';
import os from 'os';
import path from 'path';
import chalk from 'chalk';
import fs from 'fs';
import isEmpty from 'lodash-es/isEmpty.js';
import pify from 'pify';
import globby from 'globby';
import postcss from 'postcss';
import isAbsoluteUrl from 'is-absolute-url';
import mkdirp from 'mkdirp';
import pTry from 'p-try';
import hasha from 'hasha';
import Concat from 'concat-with-sourcemaps';
import constants from './constants';
import postcssAbsoluteUrls from './postcss-absolute-urls';
import rethrowPostcssError from './rethrow-postcss-error';
import errorTypes from './error-types';
import getPostcssPlugins from './get-postcss-plugins';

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
function compileStylesheets(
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
    const cssTarget = path.join(cssOutputDirectory, 'batfish-styles.css');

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
          return postcss(getPostcssPlugins(batfishConfig))
            .process(css, {
              from: filename,
              to: cssTarget,
              map: {
                inline: false,
                sourcesContent: true,
                annotation: false
              }
            })
            .catch(rethrowPostcssError)
            .then((result: any) => {
              const stylesheetResult = {
                locator: filename,
                css: result.css,
                map: result.map.toString()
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
      return globby(glob, { absolute: true })
        .then((filenames: any) => {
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
        true,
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
        /** @type {string} */
        let basename = constants.BATFISH_CSS_BASENAME;
        if (batfishConfig.production) {
          const hash = hasha(finalCss, { algorithm: 'md5' });
          basename = basename.replace(/\.css$/, `-${hash}.css`);
        }

        const finalCssWithSourcemapAnnotation = `${finalCss}/*# sourceMappingURL=${basename}.map */`;
        cssFilePath = path.join(cssOutputDirectory, basename);
        const mapFilePath = `${cssFilePath}.map`;
        return Promise.all([
          pify(fs.writeFile)(cssFilePath, finalCssWithSourcemapAnnotation),
          pify(fs.writeFile)(mapFilePath, finalMap)
        ]).then(() => cssFilePath);
      });
  });
}

compileStylesheets._clearUrlCache = () => {
  urlCache.clear();
};

export default compileStylesheets;
