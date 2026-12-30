import fs from 'fs';
import path from 'path';
import walkFiles from '../../shared/fs/walk-files';
import loadGlobby from '../../shared/fs/load-globby';
import joinUrlParts from '../../shared/utils/join-url-parts';
import constants from '../../shared/constants';
import errorTypes from '../../shared/errors/error-types';
import wrapError from '../../shared/errors/wrap-error';
import parseFrontMatter from '../../shared/utils/parse-front-matter';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import type { BatfishConfig, BatfishPageData } from '@israyyo/batfish-types';

export interface PagesDataCacheEntry {
  mtimeMs: number;
  size: number;
  pageData?: BatfishPageData;
}

export interface PagesDataCache {
  entries: Map<string, PagesDataCacheEntry>;
  initialized?: boolean;
}

export interface GetPagesDataOptions {
  cache?: PagesDataCache;
  /**
   * When the cache is initialized and no unprocessed page globs are configured,
   * only re-stat these changed page files instead of rescanning the pages
   * directory. Paths may be absolute or relative to pagesDirectory.
   */
  changedPageFiles?: Iterable<string>;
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

  const is404FilePath = (filePath: string) => {
    return (
      filePath.replace(pageExtensionRegex, '').replace(/\\/g, '/') ===
      path.join(batfishConfig.pagesDirectory, '404').replace(/\\/g, '/')
    );
  };

  const cache = options.cache;

  const readPageData = (
    filePath: string
  ): Promise<{ pageData?: BatfishPageData }> => {
    return fs.promises.readFile(filePath, 'utf8').then((content: string) => {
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
        return {};
      }

      const pagePath = pageFilePathToUrlPath(filePath);
      const pageData: BatfishPageData = {
        filePath,
        path: pagePath,
        frontMatter
      };
      if (is404FilePath(filePath)) {
        pageData.is404 = true;
        pageData.path = notFoundPath;
      }
      return { pageData };
    });
  };

  const refreshCachedFile = async (
    filePath: string,
    force: boolean
  ): Promise<void> => {
    let stats: fs.Stats;
    try {
      stats = await fs.promises.stat(filePath);
    } catch (error: any) {
      if (error && error.code === 'ENOENT') {
        cache!.entries.delete(filePath);
        return;
      }
      throw error;
    }
    const cached = cache!.entries.get(filePath);
    if (
      !force &&
      cached &&
      cached.mtimeMs === stats.mtimeMs &&
      cached.size === stats.size
    ) {
      return;
    }
    const { pageData } = await readPageData(filePath);
    if (pageData) {
      cache!.entries.set(filePath, {
        mtimeMs: stats.mtimeMs,
        size: stats.size,
        pageData
      });
    } else {
      cache!.entries.set(filePath, {
        mtimeMs: stats.mtimeMs,
        size: stats.size
      });
    }
  };

  const collectCachedPagesData = (): Record<string, BatfishPageData> => {
    const pagesData: Record<string, BatfishPageData> = {};
    cache!.entries.forEach((entry) => {
      if (entry.pageData) {
        pagesData[entry.pageData.path] = entry.pageData;
      }
    });
    return pagesData;
  };

  const validateSpaPageCount = (pageCount: number) => {
    if (batfishConfig.spa && pageCount > 1) {
      throw new errorTypes.ConfigFatalError(
        'In your Batfish config you set `spa: true`, but you have more than one page. SPA mode only allows one Batfish page.'
      );
    }
  };

  const addDefaultNotFoundPage = (
    pagesData: Record<string, BatfishPageData>
  ): Record<string, BatfishPageData> => {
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
  };

  if (
    cache?.initialized &&
    options.changedPageFiles !== undefined &&
    (!batfishConfig.unprocessedPageFiles ||
      batfishConfig.unprocessedPageFiles.length === 0)
  ) {
    const changedFiles: string[] = [];
    for (const input of options.changedPageFiles) {
      if (typeof input !== 'string' || !input) continue;
      const absolutePath = path.resolve(batfishConfig.pagesDirectory, input);
      const relativePath = path.relative(
        batfishConfig.pagesDirectory,
        absolutePath
      );
      if (
        !relativePath ||
        relativePath.startsWith('..') ||
        path.isAbsolute(relativePath) ||
        !pageExtensionRegex.test(relativePath)
      ) {
        continue;
      }
      changedFiles.push(absolutePath);
    }
    const uniqueChangedFiles = Array.from(new Set(changedFiles));
    return Promise.all(
      uniqueChangedFiles.map((filePath) => refreshCachedFile(filePath, true))
    ).then(() => {
      validateSpaPageCount(cache.entries.size);
      return addDefaultNotFoundPage(collectCachedPagesData());
    });
  }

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

  return pageFilesPromise.then(async (pageFilePaths: string[]) => {
    validateSpaPageCount(pageFilePaths.length);
    if (cache) {
      const seenFiles = new Set(pageFilePaths);
      for (const filePath of cache.entries.keys()) {
        if (!seenFiles.has(filePath)) cache.entries.delete(filePath);
      }
      await Promise.all(
        pageFilePaths.map((filePath) => refreshCachedFile(filePath, false))
      );
      cache.initialized = true;
      return addDefaultNotFoundPage(collectCachedPagesData());
    }
    const pagesData: Record<string, BatfishPageData> = {};
    await Promise.all(
      pageFilePaths.map((filePath) =>
        readPageData(filePath).then(({ pageData }) => {
          if (pageData) pagesData[pageData.path] = pageData;
        })
      )
    );
    return addDefaultNotFoundPage(pagesData);
  });
}

export default getPagesData;
