'use strict';

import fs from 'fs';
import pify from 'pify';
import postcss from 'postcss';
import postcssHtmlFilter from '@mapbox/postcss-html-filter';
import constants from './constants';
import rethrowPostcssError from './rethrow-postcss-error';

// Inline the stylesheet into a single static HTML page.
async function inlineCssPage(
  htmlPath: string,
  cssPath: string,
  cssContent: string,
  minified: boolean
): Promise<void> {
  const html: string = await pify(fs.readFile)(htmlPath, 'utf8');
  let processor = postcss().use(postcssHtmlFilter({ html }));
  if (!minified) {
    // Loading postcss-csso costs tens of milliseconds; production builds
    // already have minified CSS and never need it.
    const postcssCsso = require('postcss-csso');
    processor = processor.use(postcssCsso());
  }
  const result = await processor
    .process(cssContent, { from: cssPath, to: cssPath })
    .catch(rethrowPostcssError);
  const htmlWithCss = html.replace(
    constants.INLINE_CSS_MARKER,
    `<style>${result.css}</style>`
  );
  await pify(fs.writeFile)(htmlPath, htmlWithCss);
}

export default inlineCssPage;
