import fs from 'fs';
import path from 'path';
import walkFiles from '../../shared/fs/walk-files';
import loadGlobby from '../../shared/fs/load-globby';
import joinUrlParts from '../../shared/utils/join-url-parts';
import errorTypes from '../../shared/errors/error-types';
import wrapError from '../../shared/errors/wrap-error';
import parseFrontMatter from '../../shared/utils/parse-front-matter';
import { slash } from '../../shared/utils/normalize-path';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import { getPageExtGlob } from '@israyyo/batfish-types';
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
   * directory. Paths may be absolute or relative to srcDir.
   */
  changedPageFiles?: Iterable<string>;
}

export function createPagesDataCache(): PagesDataCache {
  return { entries: new Map() };
}

// Vue SFC pages can carry YAML front matter in a leading HTML comment:
// <!--
// ---
// title: Home
// ---
// -->
function parseVueFrontMatter(content: string): Record<string, any> {
  let source = content;
  if (source.charCodeAt(0) === 0xfeff) source = source.slice(1);
  const match = /^\s*<!--([\s\S]*?)-->/.exec(source);
  if (!match) return {};
  const comment = match[1].replace(/\r\n/g, '\n').trim();
  if (!comment.startsWith('---')) return {};
  return parseFrontMatter(comment, ['---', '---']);
}

// Get data about pages. Reads the srcDir, figures out URL paths, parses
// front matter.
// Return Promise resolves with an object whose keys are page paths and values
// are page data. See type definition for BatfishPageData.
function getPagesData(
  batfishConfig: BatfishConfig,
  options: GetPagesDataOptions = {}
) {
  const base = batfishConfig.base;
  const notFoundPath = joinUrlParts(base, '404', '');
  const pageExtGlob = getPageExtGlob(batfishConfig.framework);
  const pageExtensionPattern = pageExtGlob.slice(1, -1).replace(/,/g, '|');
  const pageExtensionRegex = new RegExp(`\\.(?:${pageExtensionPattern})$`);
  const indexPageRegex = new RegExp(`^index\\.(?:${pageExtensionPattern})$`);
  const nestedIndexPageRegex = new RegExp(
    `/index\\.(?:${pageExtensionPattern})$`
  );

  // Convert a page's file path to its URL path.
  const pageFilePathToUrlPath = (filePath: string) => {
    const relativePath = slash(path.relative(batfishConfig.srcDir, filePath));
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
      slash(filePath.replace(pageExtensionRegex, '')) ===
      slash(path.join(batfishConfig.srcDir, '404'))
    );
  };

  const cache = options.cache;

  const readPageData = (
    filePath: string
  ): Promise<{ pageData?: BatfishPageData }> => {
    return fs.promises.readFile(filePath, 'utf8').then((content: string) => {
      const extension = path.extname(filePath);
      let frontMatter: Record<string, any>;
      try {
        if (extension === '.vue') {
          frontMatter = parseVueFrontMatter(content);
        } else {
          const isMarkdown = extension === '.md';
          const delims: [string, string] = isMarkdown
            ? ['---', '---']
            : ['/*---', '---*/'];
          frontMatter = parseFrontMatter(content, delims);
        }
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
        filePath:
          batfishConfig.framework === 'vue'
            ? webpackRuntimePaths.vueDefaultNotFoundPath
            : webpackRuntimePaths.defaultNotFoundPath,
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
    (!batfishConfig.pages?.copy || batfishConfig.pages?.copy.length === 0)
  ) {
    const changedFiles: string[] = [];
    for (const input of options.changedPageFiles) {
      if (typeof input !== 'string' || !input) continue;
      const absolutePath = path.resolve(batfishConfig.srcDir, input);
      const relativePath = path.relative(batfishConfig.srcDir, absolutePath);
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

  const pagesGlob = [`**/*.${pageExtGlob}`];
  if (batfishConfig.pages?.copy) {
    pagesGlob.push(...batfishConfig.pages?.copy.map((g: any) => `!${g}`));
  }

  const pageFilesPromise = batfishConfig.pages?.copy
    ? loadGlobby()(pagesGlob, {
        cwd: batfishConfig.srcDir,
        absolute: true
      })
    : walkFiles(batfishConfig.srcDir, {
        filter: ({ relativePath }) => pageExtensionRegex.test(relativePath)
      }).then((relativePaths) =>
        relativePaths.map((relativePath) =>
          path.resolve(batfishConfig.srcDir, relativePath)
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
