import { prefixUrl } from './prefix-url';

/** Internal handler installed by the client router to perform navigation. */
export type RouteToHandler = (url: string) => void;

let delayed: string | null = null;
let routeToHandler: RouteToHandler | null = null;

/**
 * Navigate to a URL, using Batfish client-side routing when it matches a page.
 *
 * If the URL matches a Batfish route, navigation is handled without a full
 * page load. Otherwise the browser performs a regular navigation, which is
 * useful for external sites and non-Batfish pages.
 *
 * @param url - URL to navigate to.
 * @example
 * ```ts
 * import { routeTo } from '@israyyo/batfish/modules/route-to';
 *
 * // Client-side navigation when this matches a Batfish page.
 * routeTo('/about/jobs/writer/');
 *
 * // Regular browser navigation for anything else.
 * routeTo('/somewhere/else');
 * ```
 */
function routeTo(url: string) {
  if (delayed) {
    return;
  }
  if (!routeToHandler) {
    delayed = url;
    return;
  }
  routeToHandler(url);
}

/**
 * Prefix a URL with the configured `siteBasePath`, then call {@link routeTo}.
 *
 * @param url - Site-relative or absolute URL to navigate to.
 * @example
 * ```ts
 * import { routeToPrefixed } from '@israyyo/batfish/modules/route-to';
 *
 * // With siteBasePath === '/about/jobs/':
 * routeToPrefixed('writer'); // Client-side navigation to '/about/jobs/writer/'.
 * ```
 */
function routeToPrefixed(url: string) {
  routeTo(prefixUrl(url));
}

// Used by the Router to provide the function that actually does the routing.
// This slight awkwardness is just to enable the user to
// `require('@israyyo/batfish/modules/route-to')`.
routeTo._setRouteToHandler = (handler: RouteToHandler | null) => {
  routeToHandler = handler;
  if (delayed) {
    routeToHandler?.(delayed);
    delayed = null;
  }
};

// For tests.
routeTo._clearRouteToHandler = () => {
  routeToHandler = null;
};

export { routeTo, routeToPrefixed };
