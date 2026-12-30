import type { Component } from 'cordis';
import type { BatfishErrorHandler, BatfishNotificationHandler } from './events';
import type { BatfishCommand, BatfishTarget } from './enums';
import type { BatfishConfigServiceContract } from './services';

/**
 * Shared command and helper options accepted by Batfish Node APIs.
 */
export interface BatfishOptions {
  /** Compilation target used when creating Babel/Rspack configuration. */
  target?: BatfishTarget | string;
  /** Destination directory for generated files. */
  outputDirectory?: string;
  /** Root directory used to resolve project defaults. */
  projectDirectory?: string;
  /** Whether client routing should push new history entries. */
  pushState?: boolean;
  /** Whether client navigation should restore scroll position. */
  scrollToTop?: boolean;
  /** Error callback used by watchers and legacy helpers. */
  onError?: BatfishErrorHandler;
  /** Notification callback used by watchers and legacy helpers. */
  onNotification?: BatfishNotificationHandler;
  /** Callback invoked after the first development compilation finishes. */
  onFirstCompile?: () => void;
  [key: string]: any;
}

/** Options passed when validating and preparing a Batfish configuration. */
export interface BatfishValidationOptions {
  /** Skip creating and clearing the temporary directory during validation. */
  prepareTemporaryDirectory?: boolean;
}

/** Live-reload instruction emitted by development watchers. */
export type BatfishReloadEvent =
  | {
      type: 'reload';
      path?: string;
      /** Page paths that should refresh. Omit to reload all open pages. */
      routes?: string[];
    }
  | { type: 'css'; path?: string };

/** Handle for the lightweight development server with live reload. */
export interface BatfishDevServer {
  port: number;
  reload(event: BatfishReloadEvent): void;
  exit(): void;
}

/** Options accepted by watcher and listener helpers. */
export interface BatfishWatcherOptions extends BatfishOptions {
  onError: BatfishErrorHandler;
  onNotification: BatfishNotificationHandler;
  /** Notify the development server that the browser should refresh. */
  onReload?: (event: BatfishReloadEvent) => void;
}

/** A stylesheet entry accepted by `stylesheets`; arrays may be nested. */
export type BatfishStylesheet = string | BatfishStylesheet[];

/** A Babel plugin or preset entry accepted by Batfish configuration. */
export type BatfishBabelSetting = string | ((...args: any[]) => any);

/** A PostCSS plugin function or PostCSS 8 plugin object. */
export interface BatfishPostcssPluginObject {
  postcssPlugin: string;
  [key: string]: any;
}

/** A PostCSS plugin accepted by `postcssPlugins`. */
export type BatfishPostcssPlugin =
  | BatfishPostcssPluginObject
  | ((...args: any[]) => any);

/** Function or array accepted by `postcssPlugins`. */
export type BatfishPostcssPluginsInput =
  | BatfishPostcssPlugin
  | BatfishPostcssPlugin[]
  | ((defaultPlugins: any[]) => BatfishPostcssPlugin[]);

/** A script inlined into the generated static HTML document. */
export interface BatfishInlineJsEntry {
  /** Absolute path to the JavaScript file to inline. */
  filename: string;
  /** Set to `false` to skip UglifyJS minification. */
  uglify?: boolean;
}

/** One hreflang alternate entry emitted for a sitemap URL. */
export interface BatfishSitemapAlternate {
  /** BCP 47 language tag such as `en`, `zh-CN`, or `x-default`. */
  hreflang: string;
  /** Absolute URL of the alternate page. */
  href: string;
}

/**
 * Return alternate-language URLs for a site-relative output path.
 * The pathname has no leading slash or `siteBasePath`, e.g. `''`,
 * `'configuration/'`, or `'zh/configuration/'`.
 */
export type BatfishSitemapAlternateResolver = (
  pathname: string
) => BatfishSitemapAlternate[] | undefined;

/** Options controlling sitemap generation. */
export interface BatfishSitemapOptions {
  /** Path to a JS module exporting paths/folders to ignore. */
  ignoreFile?: string;
  /** Resolver for `<xhtml:link rel="alternate" hreflang="…">` entries. */
  alternates?: BatfishSitemapAlternateResolver;
}

/** Transform hook for the generated client Rspack configuration. */
export type BatfishWebpackConfigClientTransform = (config: any) => any;

/** Transform hook for the generated static-rendering Rspack configuration. */
export type BatfishWebpackConfigStaticTransform = (config: any) => any;

/** A Cordis plugin component or an entry pairing a component with config. */
export interface BatfishPluginEntry {
  /** Optional plugin name used to look up named configuration. */
  name?: string;
  /** Cordis component (function, class, or object with `apply`). */
  plugin: Component;
  /** Optional configuration passed to the plugin's `apply(ctx, config)`. */
  config?: any;
}

/** Plugin value accepted by the `plugins` configuration option. */
export type BatfishCordisPlugin = Component | BatfishPluginEntry;

/** Input accepted for `plugins`: array entries or a name-keyed record. */
export type SiteConfigPluginsInput =
  | BatfishCordisPlugin[]
  | Record<string, any>;

/** Normalized plugin list with named config slices available by plugin name. */
export type SiteConfigPlugins = BatfishCordisPlugin[] & Record<string, any>;

/** Canonical configuration type; `BatfishConfigInput` is a deprecated alias. */
export type SiteConfigInput = BatfishConfigInput;

/** Canonical validated configuration type; `BatfishConfig` is a deprecated alias. */
export type SiteConfig = BatfishConfig;

/**
 * Raw configuration object accepted from `batfish.config.js` or Node API callers.
 *
 * Every property is optional; `validateConfig` applies defaults and validates it.
 */
export interface BatfishConfigInput {
  /** Root-relative base path where the site will be deployed. */
  siteBasePath?: string;
  /** Origin where the site will be deployed. */
  siteOrigin?: string;
  /** Folder name for generated static assets. */
  publicAssetsPath?: string;
  /** Absolute path to a component wrapping the root application. */
  applicationWrapperPath?: string;
  /** Stylesheet URLs, absolute paths, or globs, possibly nested arrays. */
  stylesheets?: BatfishStylesheet[];
  /** Browserslist query or list used for production/client builds. */
  browserslist?: string | string[];
  /** Browserslist query, list, or `false` for development builds. */
  devBrowserslist?: string | string[] | false;
  /** Absolute path to the pages source directory. */
  pagesDirectory?: string;
  /** Absolute path to the static build output directory. */
  outputDirectory?: string;
  /** Absolute path to the temporary working directory. */
  temporaryDirectory?: string;
  /** Map of data selector ids to functions returning JSON-serializable data. */
  dataSelectors?: Record<string, (siteData: BatfishSiteData) => unknown>;
  /** Extra modules to include in the client vendor bundle. */
  vendorModules?: string[];
  /** Whether to install link hijacking for client-side navigation. */
  hijackLinks?: boolean;
  /**
   * Whether internal links prefetch their page chunk on hover, focus, or touch
   * intent. Only active when link hijacking is enabled.
   */
  prefetchLinks?: boolean;
  /**
   * Whether to show a slim top progress bar during slow client-side route
   * transitions. Style it with the `--batfish-route-progress-color` CSS variable.
   */
  routeProgress?: boolean;
  /** Whether to manage browser scroll restoration on navigation. */
  manageScrollRestoration?: boolean;
  /** Additional Rspack module rules. */
  webpackLoaders?: Record<string, any>[];
  /** Additional Rspack plugins applied to client and static builds. */
  webpackPlugins?: any[];
  /** Extra Cordis plugins loaded before a Batfish command runs. */
  plugins?: SiteConfigPluginsInput;
  /** Rspack condition for modules ignored in the static build. */
  webpackStaticIgnore?: any;
  /** Absolute paths of React components stubbed in the static build. */
  webpackStaticStubReactComponent?: string[];
  /** Extra Babel plugins (absolute paths or functions). */
  babelPlugins?: BatfishBabelSetting[];
  /** Extra Babel presets (absolute paths or functions). */
  babelPresets?: BatfishBabelSetting[];
  /** Options forwarded to `@babel/preset-env`. */
  babelPresetEnvOptions?: Record<string, any>;
  /** Rspack condition for files excluded from Babel/SWC loading. */
  babelExclude?: any;
  /** Rspack conditions for files included in Babel/SWC loading. */
  babelInclude?: any[];
  /** PostCSS plugins, or a function receiving default plugins. */
  postcssPlugins?: BatfishPostcssPluginsInput;
  /** File extensions handled by file-loader, or a function transforming defaults. */
  fileLoaderExtensions?: string[] | ((defaults: string[]) => string[]);
  /** Options for `@mapbox/jsxtreme-markdown-loader`. */
  jsxtremeMarkdownOptions?: Record<string, any>;
  /** Whether CSS imported from pages is handled per-page. */
  pageSpecificCss?: boolean;
  /** Whether static HTML inlines required CSS and defers the rest. */
  staticHtmlInlineDeferCss?: boolean;
  /** Whether to include the Promise polyfill in client entries. */
  includePromisePolyfill?: boolean;
  /** JavaScript files to inline into generated static HTML. */
  inlineJs?: BatfishInlineJsEntry[];
  /** Whether to build with production optimizations. */
  production?: boolean;
  /** Devtool setting for development builds; `false` disables source maps. */
  developmentDevtool?: string | false;
  /** Devtool setting for production builds; `false` disables source maps. */
  productionDevtool?: string | false;
  /** Whether to clear `outputDirectory` before building. */
  clearOutputDirectory?: boolean;
  /**
   * Whether to cache rendered static HTML per page and skip completely
   * unchanged builds when compilation, asset, CSS, and configuration inputs
   * are unchanged.
   */
  incremental?: boolean;
  /** Page globs excluded from page compilation. */
  unprocessedPageFiles?: string[];
  /** Globs within pages directory ignored by page discovery. */
  ignoreWithinPagesDirectory?: string[];
  /** Transform the client Rspack configuration before returning it. */
  webpackConfigClientTransform?: BatfishWebpackConfigClientTransform;
  /** Transform the static Rspack configuration before returning it. */
  webpackConfigStaticTransform?: BatfishWebpackConfigStaticTransform;
  /** Preferred development server port. */
  port?: number;
  /** Whether to log extra build diagnostics. */
  verbose?: boolean;
  /** Whether to build in single-page-application mode. */
  spa?: boolean;
  /** Sitemap switch or options. */
  sitemap?: boolean | BatfishSitemapOptions;
  /** Whether to emit Rspack stats output. */
  webpackStats?: boolean;
  /** Page globs to include in the build. */
  includePages?: string[];
}

/**
 * Fully validated Batfish configuration with defaults applied.
 *
 * Properties that have no default remain optional.
 */
export interface BatfishConfig {
  siteBasePath: string;
  siteOrigin?: string;
  publicAssetsPath: string;
  applicationWrapperPath: string;
  stylesheets: BatfishStylesheet[];
  browserslist: string | string[];
  devBrowserslist: string | string[] | false;
  pagesDirectory: string;
  outputDirectory: string;
  temporaryDirectory: string;
  dataSelectors?: Record<string, (siteData: BatfishSiteData) => unknown>;
  vendorModules?: string[];
  hijackLinks: boolean;
  prefetchLinks: boolean;
  routeProgress: boolean;
  manageScrollRestoration: boolean;
  webpackLoaders?: Record<string, any>[];
  webpackPlugins?: any[];
  plugins?: SiteConfigPlugins;
  webpackStaticIgnore?: any;
  webpackStaticStubReactComponent: string[];
  babelPlugins: BatfishBabelSetting[];
  babelPresets: BatfishBabelSetting[];
  babelPresetEnvOptions?: Record<string, any>;
  babelExclude: any;
  babelInclude: any[];
  postcssPlugins: BatfishPostcssPlugin[];
  fileLoaderExtensions: string[];
  jsxtremeMarkdownOptions: Record<string, any>;
  pageSpecificCss: boolean;
  staticHtmlInlineDeferCss: boolean;
  includePromisePolyfill: boolean;
  inlineJs?: BatfishInlineJsEntry[];
  production: boolean;
  developmentDevtool: string | false;
  productionDevtool: string | false;
  clearOutputDirectory: boolean;
  incremental: boolean;
  unprocessedPageFiles?: string[];
  ignoreWithinPagesDirectory?: string[];
  webpackConfigClientTransform?: BatfishWebpackConfigClientTransform;
  webpackConfigStaticTransform?: BatfishWebpackConfigStaticTransform;
  port: number;
  verbose: boolean;
  spa: boolean;
  sitemap: boolean | BatfishSitemapOptions;
  webpackStats: boolean;
  includePages?: string[];
}

/** Site data passed to data selector functions. */
export interface BatfishSiteData {
  /** Metadata for every discovered page. */
  pages: import('./pages').BatfishPageData[];
}

/** Options passed when constructing the Batfish configuration service. */
export interface BatfishConfigServiceOptions {
  rawConfig?: BatfishConfigInput;
  projectDirectory?: string;
  validationOptions?: BatfishValidationOptions;
  /** Batfish command running for this application, when created from a CLI command. */
  command?: BatfishCommand | string;
}

/** Resolved settings sent to the client application context module. */
export interface BatfishSelectedConfig {
  siteBasePath: string;
  siteOrigin: string;
  hijackLinks: boolean;
  prefetchLinks: boolean;
  routeProgress: boolean;
  manageScrollRestoration: boolean;
}

/** Options for the `createApp` Cordis application entry point. */
export interface BatfishAppOptions {
  command?: BatfishCommand | string;
  rawConfig?: BatfishConfigInput;
  projectDirectory?: string;
  validationOptions?: BatfishValidationOptions;
  commandOptions?: Record<string, any>;
  plugins?: SiteConfigPluginsInput;
}

/** Options accepted by `writeBabelrc` and the `batfishBabelrc` service. */
export interface BatfishWriteBabelrcOptions {
  outputDirectory?: string;
  projectDirectory?: string;
  target?: BatfishTarget | string;
}

/** Options accepted by `write-babelrc` command plugin. */
export interface BatfishWriteBabelrcCommandOptions
  extends BatfishWriteBabelrcOptions {
  [key: string]: any;
}

/** Runtime helpers exposed by the config service interface contract. */
export type BatfishConfigServiceLike = BatfishConfigServiceContract;
