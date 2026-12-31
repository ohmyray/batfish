import fs from 'fs';
import pify from 'pify';
import constants from '../../shared/constants';
import rethrowPostcssError from '../../shared/errors/rethrow-postcss-error';
import writeFileIfChanged from '../../shared/fs/write-file-if-changed';
import { minifyCss } from './minify-css';

type CssHtmlFilter = (html: string) => string;

// Inline the stylesheet into a single HTML string.
export async function inlineCssHtml(
  html: string,
  cssPath: string,
  filterCss: CssHtmlFilter,
  minified: boolean
): Promise<string> {
  let css: string;
  try {
    const filteredCss = filterCss(html);
    if (minified) {
      css = filteredCss;
    } else {
      // Development builds inline filtered CSS directly into each page, so
      // use the same native minifier as stylesheet compilation and keep the
      // CSSO fallback inside minifyCss for unsupported platforms.
      css = await minifyCss(filteredCss, cssPath);
    }
  } catch (error: any) {
    rethrowPostcssError(error);
  }
  return html.replace(constants.INLINE_CSS_MARKER, `<style>${css!}</style>`);
}

// Inline the stylesheet into a single static HTML page.
async function inlineCssPage(
  htmlPath: string,
  cssPath: string,
  filterCss: CssHtmlFilter,
  minified: boolean
): Promise<void> {
  const html: string = await pify(fs.readFile)(htmlPath, 'utf8');
  const htmlWithCss = await inlineCssHtml(html, cssPath, filterCss, minified);
  await writeFileIfChanged(htmlPath, htmlWithCss);
}

export default inlineCssPage;
