declare module 'batfish-internal/context' {
  export const batfishContext: import('./pages').BatfishContext;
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
declare module 'autoprefixer';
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
