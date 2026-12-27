'use strict';

import fs from 'fs';
import pify from 'pify';
import postcss from 'postcss';
import postcssCsso from 'postcss-csso';
import postcssHtmlFilter from '@mapbox/postcss-html-filter';
import constants from './constants';
import rethrowPostcssError from './rethrow-postcss-error';

// A worker script invoked by inline-css.js
function inlineCssWorker(htmlPath: any, cssPath: any, callback: any) {
  Promise.all([
    pify(fs.readFile)(cssPath, 'utf8'),
    pify(fs.readFile)(htmlPath, 'utf8')
  ])
    .then((data: any) => {
      const css = data[0];
      const html = data[1];
      return postcss()
        .use(postcssHtmlFilter({ html }))
        .use(postcssCsso())
        .process(css, { from: cssPath, to: cssPath })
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
