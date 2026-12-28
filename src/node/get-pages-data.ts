'use strict';

import fs from 'fs';
import path from 'path';
import pify from 'pify';
import globby from 'globby';
import joinUrlParts from './join-url-parts';
import constants from './constants';
import errorTypes from './error-types';
import wrapError from './wrap-error';

const jsYaml = require('js-yaml');

// Parse the front matter formats Batfish uses without loading gray-matter on
// every build. Pages that explicitly select a non-YAML language fall back to
// gray-matter so its full behavior remains available.
function parseFrontMatter(
  content: string,
  delims: [string, string]
): Record<string, any> {
  let source = content;
  if (source.charCodeAt(0) === 0xfeff) source = source.slice(1);
  const open = delims[0];
  const close = `\n${delims[1]}`;
  if (
    !source.startsWith(open) ||
    source.charAt(open.length) === open.slice(-1)
  ) {
    return {};
  }
  let matterText = source.slice(open.length);
  const newlineIndex = matterText.search(/\r?\n/);
  const languageLine =
    newlineIndex === -1 ? matterText : matterText.slice(0, newlineIndex);
  const language = languageLine.trim().toLowerCase();
  if (language && language !== 'yaml' && language !== 'yml') {
    const grayMatter = require('gray-matter');
    return (grayMatter.default || grayMatter)(content, { delims }).data;
  }
  if (language) matterText = matterText.slice(languageLine.length);
  const closeIndex = matterText.indexOf(close);
  const raw = closeIndex === -1 ? matterText : matterText.slice(0, closeIndex);
  if (raw.replace(/^\s*#[^\n]+/gm, '').trim() === '') return {};
  return jsYaml.safeLoad(raw);
}

// Get data about pages. Reads the pagesDirectory, figures out URL paths, parses
// front matter.
// Return Promise resolves with an object whose keys are page paths and values
// are page data. See type definition for BatfishPageData.
function getPagesData(batfishConfig: BatfishConfig) {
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

  let pagesData: Record<string, BatfishPageData> = {};
  const registerPage = (filePath: string) => {
    const is404 =
      filePath.replace(pageExtensionRegex, '').replace(/\\/g, '/') ===
      path.join(batfishConfig.pagesDirectory, '404').replace(/\\/g, '/');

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
      if (!published && batfishConfig.production) return;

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
    });
  };

  const pagesGlob = [`**/*.${constants.PAGE_EXT_GLOB}`];
  if (batfishConfig.unprocessedPageFiles) {
    pagesGlob.push(
      ...batfishConfig.unprocessedPageFiles.map((g: any) => `!${g}`)
    );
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
