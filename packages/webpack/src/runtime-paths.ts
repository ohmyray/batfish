'use strict';

import fs from 'node:fs';
import path from 'node:path';

// Keep runtime entry paths relative to this package so core never hardcodes
// the webpack package's build layout.
const isSource = path.extname(__filename) === '.ts';

function runtimeEntry(relativePath: string): string {
  if (!isSource) {
    return path.join(__dirname, `${relativePath}.js`);
  }
  for (const extension of ['.ts', '.tsx']) {
    const candidate = path.join(__dirname, `${relativePath}${extension}`);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return path.join(__dirname, `${relativePath}.ts`);
}

/** Absolute paths to the client/runtime assets owned by the webpack package. */
export const webpackRuntimePaths = Object.freeze({
  /** Directory containing the public `@israyyo/batfish/modules/*` helpers. */
  publicDirectory: path.join(__dirname, 'public'),
  /** EJS template used by HtmlWebpackPlugin for development. */
  htmlTemplatePath: path.join(__dirname, 'templates/html-page.ejs'),
  /** Entry that statically renders all pages to HTML during builds. */
  staticRenderPagesPath: runtimeEntry('entries/static-render-pages'),
  /** Client entry for the standard multi-page application. */
  clientEntryPath: runtimeEntry('entries/render-batfish-app'),
  /** Client entry for SPA mode. */
  spaClientEntryPath: runtimeEntry('entries/render-batfish-spa-app'),
  /** Default wrapper used when `applicationWrapperPath` is not configured. */
  emptyApplicationWrapperPath: runtimeEntry('app/empty-application-wrapper'),
  /** Built-in 404 page module used when no custom 404 page exists. */
  defaultNotFoundPath: runtimeEntry('app/default-not-found')
});

export type WebpackRuntimePaths = typeof webpackRuntimePaths;
