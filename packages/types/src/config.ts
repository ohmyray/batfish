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
  outDir?: string;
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

/** A single development compilation error shown in the browser overlay. */
export interface BatfishDevCompileError {
  /** Human-readable error message, possibly including a code frame. */
  message: string;
  /** Module identifier or source path associated with the error. */
  file?: string;
  /** Rspack error code when available. */
  code?: string;
}

/** Live-reload instruction emitted by development watchers. */
export type BatfishReloadEvent =
  | {
      type: 'reload';
      path?: string;
      /** Page paths that should refresh. Omit to reload all open pages. */
      routes?: string[];
    }
  | {
      type: 'asset';
      /** Copied non-page asset path, relative to the source directory. */
      path: string;
      /** Whether the asset was created/modified or deleted. */
      action: 'change' | 'unlink';
    }
  | { type: 'css'; path?: string }
  | {
      type: 'hmr';
      /** Compilation hash associated with the hot update. */
      hash: string;
      /** Page paths to reload if the client cannot apply the hot update. */
      routes?: string[];
    }
  | {
      type: 'overlay';
      /** Compilation errors to display; an empty list clears the overlay. */
      errors: BatfishDevCompileError[];
    };

/** Connect-style middleware accepted by the development server. */
export type BatfishDevServerMiddleware = (
  req: any,
  res: any,
  next: (error?: any) => void
) => void;

/** Handle for the lightweight development server with live reload. */
export interface BatfishDevServer {
  port: number;
  reload(event: BatfishReloadEvent): void;
  /**
   * Mark the initial successful compilation as settled so reconnecting
   * browser pages can safely reload against emitted assets and HTML. Later
   * calls refresh the current compilation hash without re-emitting readiness.
   */
  markReady?(hash?: string): void;
  /** Register middleware ahead of the built-in static handlers. */
  use?(middleware: BatfishDevServerMiddleware): (() => void) | void;
  exit(): void;
}

/** Options accepted by watcher and listener helpers. */
export interface BatfishWatcherOptions extends BatfishOptions {
  onError: BatfishErrorHandler;
  onNotification: BatfishNotificationHandler;
  /** Notify the development server that the browser should refresh. */
  onReload?: (event: BatfishReloadEvent) => void;
}

/** A stylesheet entry accepted by `styles`; arrays may be nested. */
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
 * The pathname has no leading slash or `base`, e.g. `''`,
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

/** UI framework used to render pages. */
export type BatfishFramework = 'react' | 'vue';

/** Vue-specific extensions accepted under `vue`. */
export interface BatfishVueConfigInput {
  /** Compile `.vue` SFCs for use as Vue islands inside React pages. */
  islands?: boolean;
}

/** Resolved Vue-specific extension settings. */
export interface BatfishVueConfig {
  islands: boolean;
}

/** Client-side router behavior accepted under `router`. */
export interface BatfishRouterConfigInput {
  /** Whether internal links are intercepted for client-side navigation. */
  links?: boolean;
  /** Whether internal links prefetch their page chunk on hover, focus, or touch. */
  prefetch?: boolean;
  /** Whether a slim progress bar is shown during slow route transitions. */
  progress?: boolean;
  /** Whether Batfish manages browser scroll restoration on navigation. */
  scrollRestoration?: boolean;
}

/** Resolved client-side router behavior. */
export interface BatfishRouterConfig {
  links: boolean;
  prefetch: boolean;
  progress: boolean;
  scrollRestoration: boolean;
}

/** Rspack devtool settings accepted under `devtool`. */
export interface BatfishDevtoolConfigInput {
  /** Devtool value for development builds; `false` disables source maps. */
  development?: string | false;
  /** Devtool value for production builds; `false` disables source maps. */
  production?: string | false;
}

/** Resolved Rspack devtool settings. */
export interface BatfishDevtoolConfig {
  development: string | false;
  production: string | false;
}

/** Files under `srcDir` handled as pages, copied verbatim, or ignored. */
export interface BatfishPagesConfigInput {
  /** Page globs to include in the build. */
  include?: string[];
  /** Page globs copied to the output verbatim instead of compiled as pages. */
  copy?: string[];
  /** Globs for files inside `srcDir` that should not be copied to the output. */
  ignore?: string[];
}

/** Resolved page matching and copying options. */
export interface BatfishPagesConfig {
  include?: string[];
  copy?: string[];
  ignore?: string[];
}

/**
 * Raw configuration object accepted from `batfish.config.js` or Node API callers.
 *
 * Every property is optional; `validateConfig` applies defaults and validates it.
 */
export interface SiteConfigInput {
  /** Root-relative base path where the site will be deployed. */
  base?: string;
  /** Origin where the site will be deployed. */
  origin?: string;
  /** Folder name for generated static assets. */
  assetsDir?: string;
  /** Absolute path to a component wrapping the root application. */
  appWrapper?: string;
  /** Stylesheet URLs, absolute paths, or globs, possibly nested arrays. */
  styles?: BatfishStylesheet[];
  /** Browserslist query or list used for production/client builds. */
  browsers?: string | string[];
  /** Browserslist query, list, or `false` for development builds. */
  devBrowsers?: string | string[] | false;
  /** Absolute path to the pages source directory. */
  srcDir?: string;
  /** Absolute path to the static build output directory. */
  outDir?: string;
  /** Absolute path to the temporary working directory. */
  cacheDir?: string;
  /** Map of data selector ids to functions returning JSON-serializable data. */
  data?: Record<string, (siteData: BatfishSiteData) => unknown>;
  /** Extra modules to include in the client vendor bundle. */
  vendor?: string[];
  /** UI framework used to render pages. Defaults to `react`. */
  framework?: BatfishFramework;
  /** Vue-specific options such as React-page Vue islands. */
  vue?: BatfishVueConfigInput;
  /** Client-side router behavior grouped by purpose. */
  router?: BatfishRouterConfigInput;
  /** Rspack build extensions grouped by purpose. */
  webpack?: BatfishWebpackConfigInput;
  /** Extra Cordis plugins loaded before a Batfish command runs. */
  plugins?: SiteConfigPluginsInput;
  /** Babel loader extensions grouped by purpose. */
  babel?: BatfishBabelConfigInput;
  /** PostCSS extensions grouped by purpose. */
  postcss?: BatfishPostcssConfigInput;
  /** File extensions handled by file-loader, or a function transforming defaults. */
  assetsInclude?: string[] | ((defaults: string[]) => string[]);
  /** Options for `@mapbox/jsxtreme-markdown-loader`. */
  markdown?: Record<string, any>;
  /** Whether CSS imported from pages is handled per-page. */
  pageCss?: boolean;
  /** Whether static HTML inlines required CSS and defers the rest. */
  inlineCss?: boolean;
  /** Whether to include the Promise polyfill in client entries. */
  promisePolyfill?: boolean;
  /** JavaScript files to inline into generated static HTML. */
  inlineJs?: BatfishInlineJsEntry[];
  /** Whether to build with production optimizations. */
  production?: boolean;
  /** Rspack devtool settings grouped by build mode. */
  devtool?: BatfishDevtoolConfigInput;
  /** Whether to clear `outDir` before building. */
  emptyOutDir?: boolean;
  /**
   * Whether to cache rendered static HTML per page and skip completely
   * unchanged builds when compilation, asset, CSS, and configuration inputs
   * are unchanged.
   */
  incremental?: boolean;
  /** Page matching and copying options grouped under `pages`. */
  pages?: BatfishPagesConfigInput;
  /** Hostname or IP address the development server listens on. */
  host?: string;
  /** Preferred development server port. */
  port?: number;
  /** Fail instead of selecting another port when the preferred port is in use. */
  strictPort?: boolean;
  /** Whether to log extra build diagnostics. */
  verbose?: boolean;
  /** Whether to build in single-page-application mode. */
  spa?: boolean;
  /** Sitemap switch or options. */
  sitemap?: boolean | BatfishSitemapOptions;
}

/** @deprecated Use `SiteConfigInput`. */
export type BatfishConfigInput = SiteConfigInput;

/**
 * Fully validated Batfish configuration with defaults applied.
 *
 * Properties that have no default remain optional.
 */
export interface SiteConfig {
  base: string;
  origin?: string;
  assetsDir: string;
  appWrapper: string;
  styles: BatfishStylesheet[];
  browsers: string | string[];
  devBrowsers: string | string[] | false;
  srcDir: string;
  outDir: string;
  cacheDir: string;
  data?: Record<string, (siteData: BatfishSiteData) => unknown>;
  vendor?: string[];
  framework: BatfishFramework;
  vue: BatfishVueConfig;
  router: BatfishRouterConfig;
  webpack: BatfishWebpackConfig;
  plugins?: SiteConfigPlugins;
  babel: BatfishBabelConfig;
  postcss: BatfishPostcssConfig;
  assetsInclude: string[];
  markdown: Record<string, any>;
  pageCss: boolean;
  inlineCss: boolean;
  promisePolyfill: boolean;
  inlineJs?: BatfishInlineJsEntry[];
  production: boolean;
  devtool: BatfishDevtoolConfig;
  emptyOutDir: boolean;
  incremental: boolean;
  pages: BatfishPagesConfig;
  /** Hostname or IP address the development server listens on. */
  host?: string;
  port: number;
  /** Whether to fail instead of selecting another port when the preferred port is in use. */
  strictPort: boolean;
  verbose: boolean;
  spa: boolean;
  sitemap: boolean | BatfishSitemapOptions;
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
  base: string;
  origin: string;
  framework: BatfishFramework;
  router: BatfishRouterConfig;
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
  outDir?: string;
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
