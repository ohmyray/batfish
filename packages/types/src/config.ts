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

/** A PostCSS plugin accepted by `postcss.plugins`. */
export type BatfishPostcssPlugin =
  | BatfishPostcssPluginObject
  | ((...args: any[]) => any);

/** Function or array accepted by `postcss.plugins`. */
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

/** Rspack static-build extensions accepted under `webpack.static`. */
export interface BatfishWebpackStaticConfigInput {
  /** Rspack condition for modules ignored in the static build. */
  ignore?: any;
  /** Absolute paths of React components stubbed in the static build. */
  stubComponents?: string[];
}

/** Rspack build extensions accepted under `webpack`. */
export interface BatfishWebpackConfigInput {
  /** Additional Rspack module rules. */
  loaders?: Record<string, any>[];
  /** Additional Rspack plugins applied to client and static builds. */
  plugins?: any[];
  /** Static-build-specific Rspack extensions. */
  static?: BatfishWebpackStaticConfigInput;
  /** Transform the client Rspack configuration before returning it. */
  clientTransform?: BatfishWebpackConfigClientTransform;
  /** Transform the static Rspack configuration before returning it. */
  staticTransform?: BatfishWebpackConfigStaticTransform;
  /** Whether to emit Rspack stats output. */
  stats?: boolean;
}

/** Resolved Rspack build extensions. */
export interface BatfishWebpackConfig {
  loaders?: Record<string, any>[];
  plugins?: any[];
  static: {
    ignore?: any;
    stubComponents: string[];
  };
  clientTransform?: BatfishWebpackConfigClientTransform;
  staticTransform?: BatfishWebpackConfigStaticTransform;
  stats: boolean;
}

/** Babel loader extensions accepted under `babel`. */
export interface BatfishBabelConfigInput {
  /** Extra Babel plugins (absolute paths or functions). */
  plugins?: BatfishBabelSetting[];
  /** Extra Babel presets (absolute paths or functions). */
  presets?: BatfishBabelSetting[];
  /** Options forwarded to `@babel/preset-env`. */
  presetEnv?: Record<string, any>;
  /** Rspack condition for files excluded from Babel/SWC loading. */
  exclude?: any;
  /** Rspack conditions for files included in Babel/SWC loading. */
  include?: any[];
}

/** Resolved Babel loader extensions. */
export interface BatfishBabelConfig {
  plugins: BatfishBabelSetting[];
  presets: BatfishBabelSetting[];
  presetEnv?: Record<string, any>;
  exclude: any;
  include: any[];
}

/** PostCSS extensions accepted under `postcss`. */
export interface BatfishPostcssConfigInput {
  /** PostCSS plugins, or a function receiving default plugins. */
  plugins?: BatfishPostcssPluginsInput;
}

/** Resolved PostCSS extensions. */
export interface BatfishPostcssConfig {
  plugins: BatfishPostcssPlugin[];
}

/**
 * Legacy flat configuration keys accepted for backwards compatibility.
 *
 * Prefer the grouped `webpack`, `babel`, and `postcss` options.
 */
export interface LegacySiteConfigInput {
  /** @deprecated Use `webpack.loaders`. */
  webpackLoaders?: Record<string, any>[];
  /** @deprecated Use `webpack.plugins`. */
  webpackPlugins?: any[];
  /** @deprecated Use `webpack.static.ignore`. */
  webpackStaticIgnore?: any;
  /** @deprecated Use `webpack.static.stubComponents`. */
  webpackStaticStubReactComponent?: string[];
  /** @deprecated Use `webpack.clientTransform`. */
  webpackConfigClientTransform?: BatfishWebpackConfigClientTransform;
  /** @deprecated Use `webpack.staticTransform`. */
  webpackConfigStaticTransform?: BatfishWebpackConfigStaticTransform;
  /** @deprecated Use `webpack.stats`. */
  webpackStats?: boolean;
  /** @deprecated Use `babel.plugins`. */
  babelPlugins?: BatfishBabelSetting[];
  /** @deprecated Use `babel.presets`. */
  babelPresets?: BatfishBabelSetting[];
  /** @deprecated Use `babel.presetEnv`. */
  babelPresetEnvOptions?: Record<string, any>;
  /** @deprecated Use `babel.exclude`. */
  babelExclude?: any;
  /** @deprecated Use `babel.include`. */
  babelInclude?: any[];
  /** @deprecated Use `postcss.plugins`. */
  postcssPlugins?: BatfishPostcssPluginsInput;
  /** @deprecated Use `markdownOptions`. */
  jsxtremeMarkdownOptions?: Record<string, any>;
}

/**
 * Raw configuration object accepted from `batfish.config.js` or Node API callers.
 *
 * Every property is optional; `validateConfig` applies defaults and validates it.
 */
export interface SiteConfigInput {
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
  /** Rspack build extensions grouped by purpose. */
  webpack?: BatfishWebpackConfigInput;
  /** Extra Cordis plugins loaded before a Batfish command runs. */
  plugins?: SiteConfigPluginsInput;
  /** Babel loader extensions grouped by purpose. */
  babel?: BatfishBabelConfigInput;
  /** PostCSS extensions grouped by purpose. */
  postcss?: BatfishPostcssConfigInput;
  /** File extensions handled by file-loader, or a function transforming defaults. */
  fileLoaderExtensions?: string[] | ((defaults: string[]) => string[]);
  /** Options for `@mapbox/jsxtreme-markdown-loader`. */
  markdownOptions?: Record<string, any>;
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
  /** Preferred development server port. */
  port?: number;
  /** Whether to log extra build diagnostics. */
  verbose?: boolean;
  /** Whether to build in single-page-application mode. */
  spa?: boolean;
  /** Sitemap switch or options. */
  sitemap?: boolean | BatfishSitemapOptions;
  /** Page globs to include in the build. */
  includePages?: string[];
}

/** @deprecated Use `SiteConfigInput`. Legacy flat keys remain accepted. */
export type BatfishConfigInput = SiteConfigInput & LegacySiteConfigInput;

/**
 * Fully validated Batfish configuration with defaults applied.
 *
 * Properties that have no default remain optional.
 */
export interface SiteConfig {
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
  webpack: BatfishWebpackConfig;
  plugins?: SiteConfigPlugins;
  babel: BatfishBabelConfig;
  postcss: BatfishPostcssConfig;
  fileLoaderExtensions: string[];
  markdownOptions: Record<string, any>;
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
  port: number;
  verbose: boolean;
  spa: boolean;
  sitemap: boolean | BatfishSitemapOptions;
  includePages?: string[];
}

/** @deprecated Use `SiteConfig`. */
export type BatfishConfig = SiteConfig;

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
