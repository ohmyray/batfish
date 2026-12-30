'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';
import fs from 'fs';
import pTry from 'p-try';
import joinUrlParts from '../shared/join-url-parts';
import errorTypes from '../shared/error-types';
import wrapError from '../shared/wrap-error';
import getWebpackAssetAbsolutePath from '../webpack/get-webpack-asset-absolute-path';
import {
  restoreCachedPages,
  restoreTemplatePages,
  shouldUsePageCacheCssUrlPlaceholder
} from './html-cache';
import type { BatfishRouteManifestEntry } from './route-manifest';
import { isEmpty } from '../shared/helpers';

export interface BuildHtmlOptions {
  pageCache?: {
    cacheDirectory: string;
    routeKeys?: Record<string, string>;
    templateCacheDirectory?: string;
    templateRouteKeys?: Record<string, string>;
    inlineCssTemplate?: boolean;
  };
  /** Restore all output pages directly from the page cache. */
  restoreCachedPagesOnly?: boolean;
  /** Restore all output pages from the pre-inline CSS template cache. */
  restoreTemplatePagesOnly?: boolean;
  /** Fuse template restore, inline CSS, and final HTML output into one pass. */
  inlineTemplatePages?: boolean;
  routes?: BatfishRouteManifestEntry[];
}

function loadUglifyJs(): Promise<any> {
  return import('uglify-js').then((module: any) => module.default || module);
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

    const finish = (uglifiedManifestJs: string) => {
      const cleanManifestJs = uglifiedManifestJs.replace(/\/\/#.*?map$/, '');

      let cssUrl: string | undefined;
      if (!isEmpty(batfishConfig.stylesheets) && cssFilename) {
        cssUrl = joinUrlParts(
          batfishConfig.siteBasePath,
          batfishConfig.publicAssetsPath,
          path.basename(cssFilename)
        );
      }

      const cssUrlPlaceholder = Boolean(
        options.pageCache &&
          cssUrl &&
          shouldUsePageCacheCssUrlPlaceholder(batfishConfig, cssFilename)
      );
      if (options.pageCache && options.restoreTemplatePagesOnly) {
        const templateCacheDirectory = options.pageCache.templateCacheDirectory;
        if (templateCacheDirectory) {
          if (options.inlineTemplatePages) {
            return import('./inline-template-pages')
              .then((inlineModule) => {
                const inlineTemplatePages =
                  inlineModule.default || inlineModule;
                return inlineTemplatePages({
                  batfishConfig,
                  templateCacheDirectory,
                  templateRouteKeys: options.pageCache!.templateRouteKeys || {},
                  cacheDirectory: options.pageCache!.cacheDirectory,
                  routeKeys: options.pageCache!.routeKeys || {},
                  routes: options.routes || [],
                  cssPath: cssFilename,
                  cssUrl,
                  cssUrlPlaceholder,
                  manifestJs: cleanManifestJs,
                  minified: Boolean(batfishConfig.production)
                });
              })
              .then((result) => ({
                ...result,
                manifestJs: cleanManifestJs,
                cssUrl,
                cssUrlPlaceholder
              }));
          }
          return restoreTemplatePages({
            batfishConfig,
            templateCacheDirectory,
            templateRouteKeys: options.pageCache.templateRouteKeys || {},
            routeKeys: options.pageCache.routeKeys || {},
            routes: options.routes || [],
            cssUrl
          }).then((result) => ({
            ...result,
            manifestJs: cleanManifestJs,
            cssUrl,
            cssUrlPlaceholder
          }));
        }
      }
      if (options.pageCache && options.restoreCachedPagesOnly) {
        const templateCache =
          options.pageCache.inlineCssTemplate &&
          options.pageCache.templateCacheDirectory &&
          options.pageCache.templateRouteKeys
            ? {
                cacheDirectory: options.pageCache.templateCacheDirectory,
                routeKeys: options.pageCache.templateRouteKeys
              }
            : undefined;
        return restoreCachedPages({
          batfishConfig,
          cacheDirectory: options.pageCache.cacheDirectory,
          routeKeys: options.pageCache.routeKeys || {},
          routes: options.routes || [],
          manifestJs: cleanManifestJs,
          cssUrl,
          cssUrlPlaceholder,
          ...(templateCache ? { templateCache } : {})
        }).then((result) => ({
          ...result,
          manifestJs: cleanManifestJs,
          cssUrl,
          cssUrlPlaceholder
        }));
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
        const renderPromise = options.pageCache
          ? staticRenderPages(
              batfishConfig,
              assets,
              uglifiedManifestJs,
              cssUrl,
              {
                pageCache: Object.assign({}, options.pageCache, {
                  cssUrlPlaceholder
                })
              }
            )
          : staticRenderPages(
              batfishConfig,
              assets,
              uglifiedManifestJs,
              cssUrl
            );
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
    };

    // Production Rspack output is already minified. Only development
    // manifests need the Uglify pass, so load it lazily and keep it out of
    // production builds entirely.
    if (batfishConfig.production) {
      return finish(manifestJs);
    }
    return loadUglifyJs().then((UglifyJs) => {
      const uglified = UglifyJs.minify(manifestJs);
      if (uglified.error) throw uglified.error;
      return finish(uglified.code);
    });
  });
}

export default buildHtml;
