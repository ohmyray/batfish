import { prefixUrl } from './prefix-url';

export type RouteToHandler = (url: string) => void;

let delayed: string | null = null;
let routeToHandler: RouteToHandler | null = null;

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
