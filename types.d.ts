interface BatfishOptions {
  target?: string;
  outputDirectory?: string;
  projectDirectory?: string;
  pushState?: boolean;
  scrollToTop?: boolean;
  onError?: BatfishErrorHandler;
  onNotification?: BatfishNotificationHandler;
  onFirstCompile?: () => void;
  [key: string]: any;
}

interface BatfishWatcherOptions extends BatfishOptions {
  onError: BatfishErrorHandler;
  onNotification: BatfishNotificationHandler;
}

type BatfishNotificationHandler = (message: string) => void;

interface BatfishProgress {
  percent: number;
  label: string;
  done?: boolean;
}
type BatfishErrorHandler = (error: any) => void;

interface BatfishLocation {
  pathname: string;
  search?: string;
  hash?: string;
}

interface BatfishPageData {
  filePath: string;
  path: string;
  frontMatter: Record<string, any>;
  is404?: boolean;
}

interface BatfishRoute {
  path: string;
  is404?: boolean;
  getPage: () => Promise<{ component: any; props?: Record<string, any> }>;
}

interface BatfishCompilerStats {
  startTime: number;
  endTime: number;
  hash?: string;
  compilation?: any;
  toJson: (options?: any) => any;
  toString: (options?: any) => string;
  hasErrors: () => boolean;
}

interface BatfishConfig {
  siteBasePath: string;
  siteOrigin: string;
  outputDirectory: string;
  temporaryDirectory: string;
  pagesDirectory: string;
  publicAssetsPath: string;
  applicationWrapperPath: string;
  stylesheets: any[];
  babelPlugins: any[];
  babelPresets: any[];
  browserslist: string | string[];
  devBrowserslist: string | string[] | false;
  babelPresetEnvOptions?: Record<string, any>;
  babelInclude: any[];
  babelExclude: any;
  webpackLoaders: any[];
  webpackPlugins: any[];
  plugins?: any[];
  webpackStaticIgnore: any;
  webpackStaticStubReactComponent: string[];
  webpackConfigClientTransform?: (config: any) => any;
  webpackConfigStaticTransform?: (config: any) => any;
  jsxtremeMarkdownOptions: Record<string, any>;
  developmentDevtool: string | false;
  productionDevtool: string | false;
  port: number;
  production: boolean;
  spa: boolean;
  verbose: boolean;
  staticHtmlInlineDeferCss: boolean;
  sitemap: any;
  webpackStats: boolean;
  includePages?: string[];
  unprocessedPageFiles?: string[];
  ignoreWithinPagesDirectory?: string[];
  fileLoaderExtensions: any;
  dataSelectors?: Record<string, any>;
  [key: string]: any;
}

declare module 'batfish-internal/context' {
  export const batfishContext: {
    selectedConfig: {
      siteBasePath: string;
      siteOrigin: string;
      hijackLinks: boolean;
      manageScrollRestoration: boolean;
    };
    routes: any[];
    notFoundRoute: any;
  };
}

declare module 'batfish-internal/application-wrapper' {
  import type { ComponentType } from 'react';
  const ApplicationWrapper: ComponentType<any>;
  export default ApplicationWrapper;
}

declare module '@babel/code-frame';
declare module '@mapbox/link-hijacker';
declare module '@mapbox/link-to-location';
declare module '@mapbox/postcss-html-filter';
declare module '@mapbox/query-selector-contains-node';
declare module '@mapbox/scroll-restorer';
declare module 'assets-webpack-plugin';
declare module 'autoprefixer';
declare module 'browser-sync';
declare module 'connect';
declare module 'connect-history-api-fallback';
declare module 'enzyme';
declare module 'enzyme-adapter-react-16';
declare module 'fasterror';
declare module 'findit';
declare module 'indefinite';
declare module 'is-glob';
declare module 'loader-utils';
declare module 'micromatch';
declare module 'mkdirp';
declare module 'pify';
declare module 'postcss-csso';
declare module 'postcss-url';
declare module 'react-helmet';
declare module 'serve-static';
declare module 'slugg';
declare module 'webpack-merge';
declare module 'uglify-js';
