import { batfishContext } from 'batfish-internal/context';

const MAX_URL_CACHE = 500;

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function createRouteMatchers(routes: any) {
  return [...routes]
    .sort((a, b) => b.path.length - a.path.length)
    .map((route: any) => {
      // Pages with internal routing aren't just exact matches.
      const ending = route.internalRouting ? '(/.+)?$' : '$';
      const pattern = `^${escapeRegExp(route.path).replace(
        /\//g,
        '[/]'
      )}?${ending}`;
      return { route, regExp: new RegExp(pattern) };
    });
}

let routeMatchersCache: any;
let urlPathsCache: Record<string, any> = Object.create(null);

// Find the route data that matches a URL path.
// Returns the matching route, or the not-found route if no matching route exists.
export function findMatchingRoute(urlPath: string, options?: any) {
  options = options || {};
  const useCache = options.useCache === undefined ? true : options.useCache;

  if (useCache && urlPathsCache[urlPath]) {
    return urlPathsCache[urlPath];
  }

  const matchers =
    useCache && routeMatchersCache
      ? routeMatchersCache
      : createRouteMatchers(batfishContext.routes);
  if (useCache) routeMatchersCache = matchers;

  let result = batfishContext.notFoundRoute;
  for (let i = 0; i < matchers.length; i++) {
    if (matchers[i].regExp.test(urlPath)) {
      result = matchers[i].route;
      break;
    }
  }

  if (useCache) {
    if (Object.keys(urlPathsCache).length >= MAX_URL_CACHE) {
      urlPathsCache = Object.create(null);
    }
    urlPathsCache[urlPath] = result;
  }
  return result;
}
