'use strict';

import got from 'got';
import path from 'path';
import chalk from 'chalk';
import fs from 'fs';
import { isEmpty } from 'lodash-es';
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

// Fetch and concatenate stylesheets, with source maps.
// Return Promise resolves with the absolute path to the written file.
function compileStylesheets(
  batfishConfig: BatfishConfig,
  // Defaults to batfishConfig.outputDirectory.
  specialCssOutputDirectory?: string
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
    const getStylesheetFromUrl = (url: string, index: number) => {
      const cached = urlCache.get(url);
      if (cached) {
        stylesheetContents[index] = cached;
        return Promise.resolve();
      }

      return got(url)
        .catch(() => {
          throw new errorTypes.ConfigValidationError(
            `Stylesheet at ${chalk.yellow(url)} could not be downloaded.`
          );
        })
        .then((response: any) => {
          return (
            postcss()
              // Make all the URLs in the stylesheet absolute so the new local
              // stylesheet can fetch assets like fonts and images.
              .use(postcssAbsoluteUrls({ stylesheetUrl: url }))
              .process(response.body, { from: url, to: cssTarget })
              .catch(rethrowPostcssError)
          );
        })
        .then((result: any) => {
          const contentsItem = {
            locator: url,
            css: result.css,
            map: undefined
          };
          urlCache.set(url, contentsItem);
          stylesheetContents[index] = contentsItem;
        });
    };

    const processSingleStylesheetFromFs = (filename: string) => {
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
            return {
              locator: filename,
              css: result.css,
              map: result.map.toString()
            };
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

export default compileStylesheets;
