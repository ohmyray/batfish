'use strict';

import fs from 'fs';
import pify from 'pify';
import postcss from 'postcss';
import postcssCsso from 'postcss-csso';
import postcssHtmlFilter from '@mapbox/postcss-html-filter';
import constants from './constants';
import rethrowPostcssError from './rethrow-postcss-error';

// A worker script invoked by inline-css.js
function inlineCssWorker(
  htmlPath: any,
  cssPath: any,
  cssContent: string,
  minified: boolean,
  callback: any
) {
  pify(fs.readFile)(htmlPath, 'utf8')
    .then((html: string) => {
      let processor = postcss().use(postcssHtmlFilter({ html }));
      if (!minified) {
        processor = processor.use(postcssCsso());
      }
      return processor
        .process(cssContent, { from: cssPath, to: cssPath })
        .catch(rethrowPostcssError)
        .then((result: any) => {
          return html.replace(
            constants.INLINE_CSS_MARKER,
            `<style>${result.css}</style>`
          );
        });
    })
    .then((htmlWithCss: any) => pify(fs.writeFile)(htmlPath, htmlWithCss))
    .then(
      () => {
        callback();
      },
      (error: any) => {
        callback(error);
      }
    );
}

export default inlineCssWorker;
