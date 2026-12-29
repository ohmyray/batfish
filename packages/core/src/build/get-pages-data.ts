'use strict';

import fs from 'fs';
import path from 'path';
import pify from 'pify';
import walkFiles from '../shared/walk-files';
import loadGlobby from '../shared/load-globby';
import joinUrlParts from '../shared/join-url-parts';
import constants from '../shared/constants';
import errorTypes from '../shared/error-types';
import wrapError from '../shared/wrap-error';
import parseFrontMatter from '../shared/parse-front-matter';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import type { BatfishConfig, BatfishPageData } from '@israyyo/batfish-types';

export interface PagesDataCacheEntry {
  mtimeMs: number;
  size: number;
  pageData?: BatfishPageData;
}

export interface PagesDataCache {
  entries: Map<string, PagesDataCacheEntry>;
}

export interface GetPagesDataOptions {
  cache?: PagesDataCache;
}

export function createPagesDataCache(): PagesDataCache {
  return { entries: new Map() };
}

// Get data about pages. Reads the pagesDirectory, figures out URL paths, parses
// front matter.
// Return Promise resolves with an object whose keys are page paths and values
// are page data. See type definition for BatfishPageData.
function getPagesData(
  batfishConfig: BatfishConfig,
  options: GetPagesDataOptions = {}
) {
  const base = batfishConfig.siteBasePath;
  const notFoundPath = joinUrlParts(base, '404', '');
  const pageExtensionPattern = constants.PAGE_EXT_GLOB.slice(1, -1).replace(
    /,/g,
    '|'
  );
  const pageExtensionRegex = new RegExp(`\\.(?:${pageExtensionPattern})$`);
  const indexPageRegex = new RegExp(`^index\\.(?:${pageExtensionPattern})$`);
  const nestedIndexPageRegex = new RegExp(
    `/index\\.(?:${pageExtensionPattern})$`
  );

  // Convert a page's file path to its URL path.
  const pageFilePathToUrlPath = (filePath: string) => {
    const relativePath = path
      .relative(batfishConfig.pagesDirectory, filePath)
      .replace(/\\/g, '/');
    if (indexPageRegex.test(relativePath)) {
      if (base === '/') return base;
      return base + '/';
    }
    if (nestedIndexPageRegex.test(relativePath)) {
      return joinUrlParts(base, path.dirname(relativePath), '');
    }
    return joinUrlParts(base, relativePath.replace(pageExtensionRegex, ''), '');
  };

  const cache = options.cache;
  let pagesData: Record<string, BatfishPageData> = {};
  const registerPage = (filePath: string) => {
    const is404 =
      filePath.replace(pageExtensionRegex, '').replace(/\\/g, '/') ===
      path.join(batfishConfig.pagesDirectory, '404').replace(/\\/g, '/');

    const statPage = cache
      ? fs.promises.stat(filePath)
      : Promise.resolve(undefined);
    return statPage.then((stats) => {
      const cached = cache?.entries.get(filePath);
      if (
        stats &&
        cached &&
        cached.mtimeMs === stats.mtimeMs &&
        cached.size === stats.size
      ) {
        if (cached.pageData) {
          pagesData[cached.pageData.path] = cached.pageData;
        }
        return undefined;
      }
      return pify(fs.readFile)(filePath, 'utf8').then((content: any) => {
        const isMarkdown = path.extname(filePath) === '.md';
        const delims: [string, string] = isMarkdown
          ? ['---', '---']
          : ['/*---', '---*/'];
        let frontMatter: Record<string, any>;
        try {
          frontMatter = parseFrontMatter(content, delims);
        } catch (parseError) {
          throw wrapError(parseError, errorTypes.FrontMatterError, {
            filePath
          });
        }
        const published = frontMatter.published !== false;
        if (!published && batfishConfig.production) {
          if (cache && stats) {
            cache.entries.set(filePath, {
              mtimeMs: stats.mtimeMs,
              size: stats.size
            });
          }
          return;
        }

        const pagePath = pageFilePathToUrlPath(filePath);
        const pageData: BatfishPageData = {
          filePath,
          path: pagePath,
          frontMatter
        };
        if (is404) {
          pageData.is404 = true;
          pageData.path = notFoundPath;
        }
        pagesData[pagePath] = pageData;
        if (cache && stats) {
          cache.entries.set(filePath, {
            mtimeMs: stats.mtimeMs,
            size: stats.size,
            pageData
          });
        }
      });
    });
  };

  const pagesGlob = [`**/*.${constants.PAGE_EXT_GLOB}`];
  if (batfishConfig.unprocessedPageFiles) {
    pagesGlob.push(
      ...batfishConfig.unprocessedPageFiles.map((g: any) => `!${g}`)
    );
  }

  const pageFilesPromise = batfishConfig.unprocessedPageFiles
    ? loadGlobby()(pagesGlob, {
        cwd: batfishConfig.pagesDirectory,
        absolute: true
      })
    : walkFiles(batfishConfig.pagesDirectory, {
        filter: ({ relativePath }) => pageExtensionRegex.test(relativePath)
      }).then((relativePaths) =>
        relativePaths.map((relativePath) =>
          path.resolve(batfishConfig.pagesDirectory, relativePath)
        )
      );

  return pageFilesPromise
    .then((pageFilePaths: string[]) => {
      if (batfishConfig.spa && pageFilePaths.length > 1) {
        throw new errorTypes.ConfigFatalError(
          'In your Batfish config you set `spa: true`, but you have more than one page. SPA mode only allows one Batfish page.'
        );
      }
      if (cache) {
        const seenFiles = new Set(pageFilePaths);
        for (const filePath of cache.entries.keys()) {
          if (!seenFiles.has(filePath)) cache.entries.delete(filePath);
        }
      }
      return Promise.all(pageFilePaths.map(registerPage));
    })
    .then(() => {
      if (
        !pagesData[notFoundPath] &&
        !batfishConfig.production &&
        !batfishConfig.spa
      ) {
        pagesData[notFoundPath] = {
          filePath: webpackRuntimePaths.defaultNotFoundPath,
          path: notFoundPath,
          is404: true,
          frontMatter: {}
        };
      }

      return pagesData;
    });
}

export default getPagesData;
