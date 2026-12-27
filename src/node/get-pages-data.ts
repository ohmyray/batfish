'use strict';

import fs from 'fs';
import path from 'path';
import pify from 'pify';
import globby from 'globby';
import grayMatter from 'gray-matter';
import joinUrlParts from './join-url-parts';
import constants from './constants';
import errorTypes from './error-types';
import wrapError from './wrap-error';

// Get data about pages. Reads the pagesDirectory, figures out URL paths, parses
// front matter.
// Return Promise resolves with an object whose keys are page paths and values
// are page data. See type definition for BatfishPageData.
function getPagesData(batfishConfig: BatfishConfig) {
  const base = batfishConfig.siteBasePath;
  const notFoundPath = joinUrlParts(base, '404', '');

  // Convert a page's file path to its URL path.
  const pageFilePathToUrlPath = (filePath: string) => {
    const relativePath = path
      .relative(batfishConfig.pagesDirectory, filePath)
      .replace(/\\/g, '/');
    if (/^index\.(js|md)$/.test(relativePath)) {
      if (base === '/') return base;
      return base + '/';
    }
    if (/\/index\.(js|md)$/.test(relativePath)) {
      return joinUrlParts(base, path.dirname(relativePath), '');
    }
    return joinUrlParts(base, relativePath.replace(/\.(js|md)$/, ''), '');
  };

  let pagesData: Record<string, BatfishPageData> = {};
  const registerPage = (filePath: string) => {
    const is404 =
      filePath.replace(/\.(js|md)$/, '').replace(/\\/g, '/') ===
      path.join(batfishConfig.pagesDirectory, '404').replace(/\\/g, '/');

    return pify(fs.readFile)(filePath, 'utf8').then((content: any) => {
      const isMarkdown = path.extname(filePath) === '.md';
      /** @type {{ delims: [string, string] }} */
      const grayMatterOptions = isMarkdown
        ? { delims: ['---', '---'] }
        : { delims: ['/*---', '---*/'] };
      let parsedFrontMatter;
      try {
        // @ts-expect-error 沿用原有 delims 选项，避免改变解析行为
        parsedFrontMatter = grayMatter(content, grayMatterOptions);
      } catch (parseError) {
        throw wrapError(parseError, errorTypes.FrontMatterError, {
          filePath
        });
      }
      const published = parsedFrontMatter.data.published !== false;
      if (!published && batfishConfig.production) return;

      const pagePath = pageFilePathToUrlPath(filePath);
      const pageData: BatfishPageData = {
        filePath,
        path: pagePath,
        frontMatter: parsedFrontMatter.data
      };
      if (is404) {
        pageData.is404 = true;
        pageData.path = notFoundPath;
      }
      pagesData[pagePath] = pageData;
    });
  };

  const pagesGlob = [`**/*.${constants.PAGE_EXT_GLOB}`];
  if (batfishConfig.unprocessedPageFiles) {
    pagesGlob.push(...batfishConfig.unprocessedPageFiles.map((g: any) => `!${g}`));
  }

  return globby(pagesGlob, {
    cwd: batfishConfig.pagesDirectory,
    absolute: true
  })
    .then((pageFilePaths: any) => {
      if (batfishConfig.spa && pageFilePaths.length > 1) {
        throw new errorTypes.ConfigFatalError(
          'In your Batfish config you set `spa: true`, but you have more than one page. SPA mode only allows one Batfish page.'
        );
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
          filePath: path.join(__dirname, '../webpack/default-not-found.js'),
          path: notFoundPath,
          is404: true,
          frontMatter: {}
        };
      }

      return pagesData;
    });
}

export default getPagesData;
