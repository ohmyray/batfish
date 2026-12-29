import scrollRestorer from '@mapbox/scroll-restorer';
import { findMatchingRoute } from './find-matching-route';
import { scrollToFragment } from './scroll-to-fragment';
import {
  _invokeRouteChangeStartCallbacks,
  _invokeRouteChangeEndCallbacks
} from '@israyyo/batfish/modules/route-change-listeners';
import { getCurrentLocation } from './get-current-location';
import { getWindow } from './get-window';
import type { BatfishLocation, BatfishOptions } from '@israyyo/batfish-types';

let navigationToken = 0;

export function changePage(
  nextLocation: BatfishLocation,
  setRouterState: any,
  options: BatfishOptions = {},
  onFinish?: any
) {
  const win = getWindow();
  const token = ++navigationToken;
  const matchingRoute = findMatchingRoute(nextLocation.pathname);
  const nextUrl = [
    nextLocation.pathname,
    nextLocation.search,
    nextLocation.hash
  ].join('');
  // Call the change-start callbacks immediately, not after the page chunk
  // has already been fetched.
  const startChange = _invokeRouteChangeStartCallbacks(nextLocation.pathname);
  return matchingRoute
    .getPage()
    .then((pageModule: any) => {
      return startChange.then(() => pageModule);
    })
    .then((pageModule: any) => {
      if (token !== navigationToken) return;
      if (options.pushState) {
        win.history.pushState({}, null as any, nextUrl);
      }
      const nextState = {
        path: matchingRoute.path,
        PageComponent: pageModule.component,
        pageProps: pageModule.props,
        location: getCurrentLocation()
      };
      setRouterState(nextState, () => {
        if (nextLocation.hash) {
          scrollToFragment();
        } else if (options.scrollToTop) {
          win.scrollTo(0, 0);
        } else if (scrollRestorer.getSavedScroll()) {
          scrollRestorer.restoreScroll();
        }
        if (onFinish) onFinish();
        _invokeRouteChangeEndCallbacks(nextLocation.pathname);
      });
    });
}
