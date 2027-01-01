import { createRequire } from 'node:module';
import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';
import fs from 'fs';
import pify from 'pify';
import isGlob from 'is-glob';
import loadGlobby from '../../shared/fs/load-globby';
import { removePath } from '../../shared/fs/remove-path';
import isAbsoluteUrl from 'is-absolute-url';
import mkdirp from 'mkdirp';
import pTry from 'p-try';
import hasha from 'hasha';
import constants from '../../shared/constants';
import postcssAbsoluteUrls from '../../config/postcss/postcss-absolute-urls';
import rethrowPostcssError from '../../shared/errors/rethrow-postcss-error';
import getPostcssPlugins from '../../config/postcss/get-postcss-plugins';
import { minifyCss } from './minify-css';
import {
  cacheRemoteStylesheet,
  clearRemoteStylesheetUrlCache,
  getCachedRemoteStylesheet,
  loadRemoteStylesheet
} from './remote-stylesheet';
import {
  copyDirectoryFiles,
  resolveCssBuildCacheDirectory,
  restoreCssCache,
  saveCssCache
} from './css-build-cache';
import { slash } from '../../shared/utils/normalize-path';
import { isEmpty } from '../../shared/utils/helpers';
import {
  collectVueSfcStylesheets,
  type VueSfcStylesheet
} from './vue-sfc-styles';

const require = createRequire(import.meta.url);

// Loading PostCSS and its source-map concatenator costs a noticeable part of
// a warm incremental build. Only require them when styles actually need
// to be compiled instead of when restoring a cached CSS artifact.
function loadPostcss(): any {
  const postcssModule = require('postcss');
  return postcssModule.default || postcssModule;
}

function loadConcatWithSourcemaps(): any {
  const concatModule = require('concat-with-sourcemaps');
  return concatModule.default || concatModule;
}

// Fetch and concatenate styles, with source maps.
// Return Promise resolves with the absolute path to the written file.
function compileStylesheetsUncached(
  batfishConfig: BatfishConfig,
  // Defaults to batfishConfig.outDir.
  specialCssOutputDirectory?: string,
  // Optional cache of processed local styles, used by watch mode to skip
  // recompiling files that have not changed.
  localStylesheetCache?: Map<string, any>
) {
  const cssOutputDirectory = specialCssOutputDirectory || batfishConfig.outDir;

  return pTry(() => {
    const vueStylesheets = collectVueSfcStylesheets(batfishConfig);
    if (isEmpty(batfishConfig.styles) && vueStylesheets.length === 0) return;
    const postcss = loadPostcss();
    const Concat = loadConcatWithSourcemaps();
    const cssTarget = path.join(cssOutputDirectory, 'batfish-styles.css');
    const shouldEmitSourceMap =
      !batfishConfig.production || Boolean(batfishConfig.devtool.production);
    // Lightning CSS minifies each source file before concatenation. Source-map
    // builds keep the PostCSS CSSO path so existing map composition is
    // preserved.
    const useLightningCssMinifier =
      Boolean(batfishConfig.production) && !shouldEmitSourceMap;

    // Ensure the styles are concatenated in the order specified.
    // Each item will be an object with locator, css, and map properties.
    // After all are accumulated, we'll concatenate them together in that order.
    const stylesheetContents: any[] = [];

    // Get a CSS from a URL and insert it into stylesheetContents
    // at the specified index.
    const getStylesheetFromUrl = async (url: string, index: number) => {
      const cached = getCachedRemoteStylesheet(url);
      if (cached) {
        stylesheetContents[index] = cached;
        return;
      }

      const response = await loadRemoteStylesheet(url);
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
      cacheRemoteStylesheet(url, contentsItem);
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
      const normalizeGlob = (g: any) => (typeof g === 'string' ? slash(g) : g);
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
      // Since items in styles can be an array (fancy glob),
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

    const processVueStylesheet = (stylesheet: VueSfcStylesheet) => {
      return postcss(
        getPostcssPlugins(batfishConfig, {
          minify: !useLightningCssMinifier
        })
      )
        .process(stylesheet.css, {
          from: stylesheet.from,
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
        .then(async (result: any) => ({
          locator: stylesheet.locator,
          css: useLightningCssMinifier
            ? await minifyCss(result.css, stylesheet.from)
            : result.css,
          map: result.map ? result.map.toString() : undefined
        }));
    };

    let cssFilePath: string;
    return Promise.all(
      (batfishConfig.styles || []).map((locator: any, index: number) => {
        if (!Array.isArray(locator) && isAbsoluteUrl(locator)) {
          return getStylesheetFromUrl(locator, index);
        }
        return getStylesheetFromFs(locator, index);
      })
    )
      .then(() =>
        Promise.all(vueStylesheets.map(processVueStylesheet)).then(
          (processedVueStyles) => {
            stylesheetContents.push(...processedVueStyles);
          }
        )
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

function compileStylesheets(
  batfishConfig: BatfishConfig,
  specialCssOutputDirectory?: string,
  localStylesheetCache?: Map<string, any>
) {
  const cacheDirectory = resolveCssBuildCacheDirectory(
    batfishConfig,
    localStylesheetCache
  );
  if (!cacheDirectory) {
    return compileStylesheetsUncached(
      batfishConfig,
      specialCssOutputDirectory,
      localStylesheetCache
    );
  }
  const outDir = specialCssOutputDirectory || batfishConfig.outDir;
  return restoreCssCache(cacheDirectory, outDir).then((restoredCssPath) => {
    if (restoredCssPath) return restoredCssPath;
    const stagingDirectory = path.join(
      batfishConfig.cacheDir,
      'css-cache-staging'
    );
    const cleanup = () => removePath(stagingDirectory);
    return cleanup()
      .then(() => compileStylesheetsUncached(batfishConfig, stagingDirectory))
      .then((stagingCssPath) => {
        if (!stagingCssPath) return undefined;
        return copyDirectoryFiles(stagingDirectory, outDir)
          .then(() => saveCssCache(stagingDirectory, cacheDirectory))
          .then(() =>
            path.join(outDir, path.relative(stagingDirectory, stagingCssPath))
          );
      })
      .then(
        (result) => cleanup().then(() => result),
        (error) => cleanup().then(() => Promise.reject(error))
      );
  });
}

compileStylesheets._clearUrlCache = () => {
  clearRemoteStylesheetUrlCache();
};

export default compileStylesheets;
