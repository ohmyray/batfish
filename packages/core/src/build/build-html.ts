'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';
import fs from 'fs';
import pTry from 'p-try';
import joinUrlParts from '../shared/join-url-parts';
import errorTypes from '../shared/error-types';
import wrapError from '../shared/wrap-error';
import UglifyJs from 'uglify-js';
import getWebpackAssetAbsolutePath from '../webpack/get-webpack-asset-absolute-path';
import { shouldUsePageCacheCssUrlPlaceholder } from './html-cache';
import { isEmpty } from '../shared/helpers';

export interface BuildHtmlOptions {
  pageCache?: {
    cacheDirectory: string;
    routeKeys?: Record<string, string>;
  };
}

function buildHtml(
  batfishConfig: BatfishConfig,
  cssFilename?: any,
  options: BuildHtmlOptions = {}
) {
  return pTry(() => {
    const assetsDirectory = path.join(
      batfishConfig.outputDirectory,
      batfishConfig.publicAssetsPath
    );

    // This file reading is synced to make scoping easier, and with so few
    // files doesn't matter for performance.
    const rawAssets = fs.readFileSync(
      path.join(assetsDirectory, 'assets.json'),
      'utf8'
    );
    const assets = Object.freeze(JSON.parse(rawAssets));
    const manifestJs = fs.readFileSync(
      getWebpackAssetAbsolutePath(batfishConfig, assets.manifest.js),
      'utf8'
    );

    // Production Rspack output is already minified. Only development
    // manifests need the Uglify pass before being inlined into HTML.
    let uglifiedManifestJs = manifestJs;
    if (!batfishConfig.production) {
      const uglified = UglifyJs.minify(manifestJs);
      if (uglified.error) throw uglified.error;
      uglifiedManifestJs = uglified.code;
    }
    const cleanManifestJs = uglifiedManifestJs.replace(/\/\/#.*?map$/, '');

    let cssUrl: string | undefined;
    if (!isEmpty(batfishConfig.stylesheets) && cssFilename) {
      cssUrl = joinUrlParts(
        batfishConfig.siteBasePath,
        batfishConfig.publicAssetsPath,
        path.basename(cssFilename)
      );
    }

    try {
      const staticRenderPagesPath = path.join(
        assetsDirectory,
        'static-render-pages.js'
      );
      delete require.cache[staticRenderPagesPath];
      const staticRenderPagesModule = require(staticRenderPagesPath);
      const staticRenderPages =
        staticRenderPagesModule.default || staticRenderPagesModule;
      const cssUrlPlaceholder = Boolean(
        options.pageCache &&
          cssUrl &&
          shouldUsePageCacheCssUrlPlaceholder(batfishConfig, cssFilename)
      );
      const renderPromise = options.pageCache
        ? staticRenderPages(batfishConfig, assets, uglifiedManifestJs, cssUrl, {
            pageCache: Object.assign({}, options.pageCache, {
              cssUrlPlaceholder
            })
          })
        : staticRenderPages(batfishConfig, assets, uglifiedManifestJs, cssUrl);
      return renderPromise
        .then((result: any) => {
          if (options.pageCache && result && typeof result === 'object') {
            return Object.assign({}, result, {
              manifestJs: cleanManifestJs,
              cssUrl,
              cssUrlPlaceholder
            });
          }
          return result;
        })
        .catch((error: any) => {
          throw wrapError(error, errorTypes.WebpackNodeExecutionError);
        });
    } catch (requireError) {
      throw wrapError(requireError, errorTypes.WebpackNodeParseError);
    }
  });
}

export default buildHtml;
