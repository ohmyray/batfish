import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep runtime entry paths relative to this package so core never hardcodes
// the webpack package's build layout.
const currentFilePath = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFilePath);
const isSource = path.extname(currentFilePath) === '.ts';

function runtimeEntry(relativePath: string): string {
  if (!isSource) {
    return path.join(currentDirectory, `${relativePath}.js`);
  }
  for (const extension of ['.ts', '.tsx']) {
    const candidate = path.join(
      currentDirectory,
      `${relativePath}${extension}`
    );
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return path.join(currentDirectory, `${relativePath}.ts`);
}

/** Absolute paths to the client/runtime assets owned by the webpack package. */
export const webpackRuntimePaths = Object.freeze({
  /** Directory containing the public `@israyyo/batfish/modules/*` helpers. */
  publicDirectory: path.join(currentDirectory, 'public'),
  /** EJS template used by HtmlWebpackPlugin for development. */
  htmlTemplatePath: path.join(currentDirectory, 'templates/html-page.ejs'),
  /** Entry that statically renders all pages to HTML during builds. */
  staticRenderPagesPath: runtimeEntry('entries/static-render-pages'),
  /** Entry that statically renders Vue pages to HTML during builds. */
  vueStaticRenderPagesPath: runtimeEntry('entries/static-render-pages-vue'),
  /** Client entry for the Vue renderer. */
  vueClientEntryPath: runtimeEntry('entries/render-batfish-app-vue'),
  /** Client entry for Vue SPA mode. */
  vueSpaClientEntryPath: runtimeEntry('entries/render-batfish-spa-app-vue'),
  /** Default Vue application wrapper used when `appWrapper` is not configured. */
  vueEmptyApplicationWrapperPath: runtimeEntry('vue/empty-application-wrapper'),
  /** Built-in Vue 404 page used when no custom 404 page exists. */
  vueDefaultNotFoundPath: runtimeEntry('vue/default-not-found'),
  /** Client entry for the standard multi-page application. */
  clientEntryPath: runtimeEntry('entries/render-batfish-app'),
  /** Client entry for SPA mode. */
  spaClientEntryPath: runtimeEntry('entries/render-batfish-spa-app'),
  /** Default wrapper used when `appWrapper` is not configured. */
  emptyApplicationWrapperPath: runtimeEntry(
    'app/components/empty-application-wrapper'
  ),
  /** Built-in 404 page module used when no custom 404 page exists. */
  defaultNotFoundPath: runtimeEntry('app/components/default-not-found'),
  /** Legacy fallback aliased to `react-dom/client` on React < 18. */
  legacyReactDomClientPath: runtimeEntry('render/legacy-react-dom-client')
});

/** Type of the frozen `webpackRuntimePaths` map. */
export type WebpackRuntimePaths = typeof webpackRuntimePaths;
