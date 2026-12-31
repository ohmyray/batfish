import {
  defineComponent,
  h,
  markRaw,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  reactive,
  shallowRef,
  watch
} from 'vue';
import linkHijacker from '@mapbox/link-hijacker';
import scrollRestorer from '@mapbox/scroll-restorer';
import linkToLocation from '@mapbox/link-to-location';
import querySelectorContainsNode from '@mapbox/query-selector-contains-node';
import ApplicationWrapper from 'batfish-internal/application-wrapper';
import { batfishContext } from 'batfish-internal/context';
import { routeTo } from '@israyyo/batfish/modules/route-to';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { findMatchingRoute } from '../app/routing/find-matching-route';
import { scrollToFragment } from '../app/routing/scroll-to-fragment';
import { getWindow } from '../app/routing/get-window';
import { changePage } from '../app/routing/change-page';
import { getCurrentLocation } from '../app/routing/get-current-location';
import { setupLinkPrefetch } from '../app/routing/prefetch-links';
import {
  createRouteProgress,
  type RouteProgressController
} from '../app/routing/route-progress';
import {
  BATFISH_VUE_HEAD_KEY,
  createInitialVueHeadState,
  resetVueHeadState,
  type BatfishVueHeadState
} from './head-state';
import type { BatfishLocation } from '@israyyo/batfish-types';

const { base, origin, router } = batfishContext.selectedConfig;
const {
  scrollRestoration: manageScrollRestoration,
  links: hijackLinks,
  prefetch: prefetchLinks,
  progress: routeProgress
} = router;

// Match the React runtime: configure prefixUrl before any component renders.
prefixUrl._configure(base, origin);

export interface CreateBatfishVueRootOptions {
  startingPath?: string;
  pageModule: any;
  spa?: boolean;
  /** Shared head object used by the static renderer to read collected tags. */
  headState?: BatfishVueHeadState;
}

export interface BatfishVueRootInstance {
  component: any;
  headState: BatfishVueHeadState;
}

function applyHeadToDocument(state: BatfishVueHeadState) {
  if (typeof document === 'undefined') return;
  document.title = state.title || '';
  const html = document.documentElement;
  Object.keys(state.htmlAttributes || {}).forEach((key) => {
    html.setAttribute(key, state.htmlAttributes[key]);
  });
  if (state.bodyAttributes) {
    Object.keys(state.bodyAttributes).forEach((key) => {
      document.body?.setAttribute(key, state.bodyAttributes[key]);
    });
  }
  document
    .querySelectorAll('[data-batfish-vue-head]')
    .forEach((element) => element.remove());
  (state.meta || []).forEach((attributes) => {
    const element = document.createElement('meta');
    element.setAttribute('data-batfish-vue-head', '');
    Object.keys(attributes).forEach((key) => {
      element.setAttribute(key, attributes[key]);
    });
    document.head.appendChild(element);
  });
  (state.link || []).forEach((attributes) => {
    const element = document.createElement('link');
    element.setAttribute('data-batfish-vue-head', '');
    Object.keys(attributes).forEach((key) => {
      element.setAttribute(key, attributes[key]);
    });
    document.head.appendChild(element);
  });
}

function createStartingLocation(pathname: string): BatfishLocation {
  const location: BatfishLocation = { pathname };
  if (typeof window !== 'undefined') {
    location.search = window.location.search;
    location.hash = window.location.hash;
  }
  return location;
}

export function createBatfishVueRoot(
  options: CreateBatfishVueRootOptions
): BatfishVueRootInstance {
  const headState =
    options.headState ||
    (reactive(createInitialVueHeadState()) as BatfishVueHeadState);
  const startingPath = options.startingPath || '/';
  const startingLocation = createStartingLocation(startingPath);

  let popstateHandler: ((event: Event) => void) | null = null;
  let unhijackLinks: (() => void) | null = null;
  let unprefetchLinks: (() => void) | null = null;
  let progressController: RouteProgressController | null = null;
  let scrollRestorerStarted = false;
  const prefetchedPaths = new Set<string>();

  const component = defineComponent({
    name: 'BatfishVueRoot',
    setup() {
      provide(BATFISH_VUE_HEAD_KEY, headState);

      const state = shallowRef({
        path: startingPath,
        component: markRaw(options.pageModule.component),
        pageProps: options.pageModule.props || {},
        location: startingLocation
      });

      if (typeof window !== 'undefined') {
        watch(
          headState,
          () => {
            applyHeadToDocument(headState);
          },
          { deep: true }
        );
        watch(
          () => state.value,
          () => {
            nextTick(() => applyHeadToDocument(headState));
          }
        );
      }

      const setRouterState = (nextState: any, callback?: () => void) => {
        resetVueHeadState(headState);
        state.value = {
          path: nextState.path || state.value.path,
          component: nextState.PageComponent
            ? markRaw(nextState.PageComponent)
            : null,
          pageProps: nextState.pageProps || {},
          location: nextState.location || getClientLocation(state.value.path)
        };
        nextTick(() => {
          applyHeadToDocument(headState);
          if (callback) callback();
        });
      };

      const getClientLocation = (fallbackPath: string): BatfishLocation => {
        if (typeof window === 'undefined') return { pathname: fallbackPath };
        return getCurrentLocation();
      };

      const prefetchRoute = (pathname: string) => {
        if (prefetchedPaths.has(pathname)) return;
        const matchingRoute = findMatchingRoute(pathname);
        if (matchingRoute.is404 || matchingRoute.path === state.value.path) {
          return;
        }
        prefetchedPaths.add(pathname);
        if (prefetchedPaths.size > 500) {
          const oldest = prefetchedPaths.values().next().value;
          if (oldest !== undefined) prefetchedPaths.delete(oldest);
        }
        let pagePromise;
        try {
          pagePromise = matchingRoute.getPage();
        } catch {
          prefetchedPaths.delete(pathname);
          return;
        }
        Promise.resolve(pagePromise).catch(() => {
          prefetchedPaths.delete(pathname);
        });
      };

      const runRouteChange = (
        nextLocation: BatfishLocation,
        changeOptions?: any
      ) => {
        if (progressController) progressController.start();
        const result = changeOptions
          ? changePage(nextLocation, setRouterState, changeOptions)
          : changePage(nextLocation, setRouterState);
        if (progressController) {
          Promise.resolve(result).then(
            () => progressController?.done(),
            () => progressController?.done()
          );
        }
        return result;
      };

      const routeToHandler = (input: any) => {
        const win = getWindow();
        const targetLocation = linkToLocation(input);
        if (findMatchingRoute(targetLocation.pathname).is404) {
          return win.location.assign(input);
        }
        runRouteChange(targetLocation, {
          pushState: true,
          scrollToTop:
            win.location.pathname !== targetLocation.pathname ||
            !targetLocation.hash
        });
      };

      onMounted(() => {
        if (options.spa) return;
        if (manageScrollRestoration) {
          scrollRestorer.start({ autoRestore: false });
          scrollRestorerStarted = true;
        }
        const win = getWindow();
        if (!win.location.hash && manageScrollRestoration) {
          scrollRestorer.restoreScroll();
        } else {
          scrollToFragment();
        }
        if (routeProgress) {
          progressController = createRouteProgress();
        }
        routeTo._setRouteToHandler(routeToHandler);
        popstateHandler = (event: Event) => {
          event.preventDefault();
          runRouteChange({
            pathname: win.location.pathname,
            search: win.location.search,
            hash: win.location.hash
          });
        };
        win.addEventListener('popstate', popstateHandler);

        if (hijackLinks) {
          unhijackLinks = linkHijacker.hijack(
            {
              skipFilter: (link: any) =>
                querySelectorContainsNode('[data-batfish-no-hijack]', link)
            },
            routeToHandler
          );
          if (prefetchLinks) {
            unprefetchLinks = setupLinkPrefetch(prefetchRoute);
          }
        }

        const currentLocation = getCurrentLocation();
        const prev = state.value.location;
        if (
          prev.pathname !== currentLocation.pathname ||
          prev.hash !== currentLocation.hash ||
          prev.search !== currentLocation.search
        ) {
          state.value = {
            ...state.value,
            location: currentLocation
          };
        }
      });

      onBeforeUnmount(() => {
        if (typeof window === 'undefined') return;
        const win = getWindow();
        if (popstateHandler) {
          win.removeEventListener('popstate', popstateHandler);
          popstateHandler = null;
        }
        if (unhijackLinks) {
          unhijackLinks();
          unhijackLinks = null;
        }
        if (unprefetchLinks) {
          unprefetchLinks();
          unprefetchLinks = null;
        }
        if (progressController) {
          progressController.destroy();
          progressController = null;
        }
        if (scrollRestorerStarted) {
          scrollRestorer.end();
          scrollRestorerStarted = false;
        }
        routeTo._setRouteToHandler(null);
      });

      return () => {
        const current = state.value;
        const page = current.component
          ? h(current.component, {
              ...(current.pageProps || {}),
              location: current.location
            })
          : null;
        return h(ApplicationWrapper, null, {
          default: () => page
        });
      };
    }
  });

  return { component, headState };
}
