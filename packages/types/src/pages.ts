import type { BatfishSelectedConfig } from './config';

/** Browser location fields captured by Batfish routing helpers. */
export interface BatfishLocation {
  /** Pathname portion of the URL. */
  pathname: string;
  /** Query string including the leading `?`, when present. */
  search?: string;
  /** Fragment including the leading `#`, when present. */
  hash?: string;
}

/** Metadata discovered for a single page source file. */
export interface BatfishPageData {
  /** Absolute path to the source page file. */
  filePath: string;
  /** URL path assigned to the page. */
  path: string;
  /** Parsed front matter object from the page file. */
  frontMatter: Record<string, any>;
  /** Whether this page is the custom 404 route. */
  is404?: boolean;
}

/** Component and props loaded for a route. */
export interface BatfishPageModule {
  /** Default-exported page component. */
  component: any;
  /** Props injected into the page component, including front matter. */
  props?: Record<string, any>;
}

/** Route entry used by the client router and static renderer. */
export interface BatfishRoute {
  /** URL path handled by the route. */
  path: string;
  /** Whether this route renders the 404 page. */
  is404?: boolean;
  /** Whether the route uses internal routing behavior. */
  internalRouting?: boolean;
  /** Lazy loader returning the page component and props. */
  getPage: () => Promise<BatfishPageModule>;
}

/** Generated `batfish-internal/context` module shape. */
export interface BatfishContext {
  /** Site-wide settings derived from the validated configuration. */
  selectedConfig: BatfishSelectedConfig;
  /** All page routes sorted by path. */
  routes: BatfishRoute[];
  /** Fallback route used when no route matches. */
  notFoundRoute: BatfishRoute;
}

/** Options accepted by the static HTML page renderer. */
export interface BatfishRenderHtmlPageOptions {
  route: BatfishRoute;
  inlineJsScripts: string;
  css: string;
  appendToBody: string[];
  spa: boolean;
}
