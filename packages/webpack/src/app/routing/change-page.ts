import scrollRestorer from '@mapbox/scroll-restorer';
import { findMatchingRoute } from './find-matching-route';
import { scrollToFragment } from './scroll-to-fragment';
import {
  _invokeRouteChangeStartCallbacks,
  _invokeRouteChangeEndCallbacks
} from '@israyyo/batfish/modules/route-change-listeners';
import { getCurrentLocation } from './get-current-location';
import { getWindow } from './get-window';
import {
  isChunkLoadError,
  reloadForChunkLoadError,
  waitForDevOverlayRecovery,
  type DevOverlayRecovery
} from './chunk-load-recovery';
import type { BatfishLocation, BatfishOptions } from '@israyyo/batfish-types';

let navigationToken = 0;
let pendingRecovery: DevOverlayRecovery | undefined;

function cancelPendingRecovery() {
  const pending = pendingRecovery;
  pendingRecovery = undefined;
  if (pending) pending.cancel();
}

export function changePage(
  nextLocation: BatfishLocation,
  setRouterState: any,
  options: BatfishOptions = {},
  onFinish?: any
) {
  const win = getWindow();
  const token = ++navigationToken;
  cancelPendingRecovery();
  const matchingRoute = findMatchingRoute(nextLocation.pathname);
  const nextUrl = [
    nextLocation.pathname,
    nextLocation.search,
    nextLocation.hash
  ].join('');
  // Call the change-start callbacks immediately, not after the page chunk
  // has already been fetched.
  const startChange = _invokeRouteChangeStartCallbacks(nextLocation.pathname);

  const applyPage = (pageModule: any) => {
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
  };

  const loadPage = () =>
    Promise.resolve(matchingRoute.getPage()).then((pageModule: any) => {
      return startChange.then(() => pageModule);
    });

  const attempt = (): Promise<void> =>
    loadPage().then(applyPage, (error) => {
      if (token !== navigationToken) throw error;
      if (!win || !isChunkLoadError(error)) throw error;
      if (process.env.DEV_SERVER) {
        const recovery = waitForDevOverlayRecovery(win, error);
        pendingRecovery = recovery;
        return recovery.promise.then(
          () => {
            if (pendingRecovery === recovery) pendingRecovery = undefined;
            if (token !== navigationToken) throw error;
            return attempt();
          },
          (recoveryError) => {
            if (pendingRecovery === recovery) pendingRecovery = undefined;
            throw recoveryError;
          }
        );
      }
      reloadForChunkLoadError(win, nextUrl);
      throw error;
    });

  return attempt();
}
