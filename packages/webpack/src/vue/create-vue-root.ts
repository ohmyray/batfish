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
import { applyHeadToDocument } from '../public/vue-head';
import { focusRouteDestination } from './route-focus';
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
  /** Swap the active page module in place for development HMR. */
  updatePageModule(pageModule: any): boolean;
}

function withFrontMatterFallback(
  headState: BatfishVueHeadState,
  pageProps: any
): BatfishVueHeadState {
  const frontMatter = pageProps?.frontMatter || {};
  const meta = (headState.meta || []).map((item) => ({ ...item }));
  const hasDescription = meta.some(
    (item) => String(item.name || '').toLowerCase() === 'description'
  );
  if (!hasDescription && frontMatter.description) {
    meta.push({
      name: 'description',
      content: String(frontMatter.description)
    });
  }
  return {
    title: headState.title || frontMatter.title || '',
    htmlAttributes: headState.htmlAttributes || {},
    bodyAttributes: headState.bodyAttributes || {},
    meta,
    link: headState.link || []
  };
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
  let applyHotUpdate: ((pageModule: any) => boolean) | null = null;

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

      const applyCurrentHead = () => {
        applyHeadToDocument(
          withFrontMatterFallback(headState, state.value.pageProps)
        );
      };

      applyHotUpdate = (pageModule: any) => {
        const nextComponent = pageModule && pageModule.component;
        if (!nextComponent) return false;
        const nextProps = pageModule.props || {};
        const current = state.value;
        const sameComponent = current.component === nextComponent;
        const sameProps =
          JSON.stringify(current.pageProps || {}) === JSON.stringify(nextProps);
        if (sameComponent && sameProps) return false;
        if (
          !sameComponent &&
          current.component &&
          nextComponent.__hmrId &&
          current.component.__hmrId === nextComponent.__hmrId
        ) {
          // Vue's SFC HMR runtime patches instances in place; keep the
          // original component reference so local state is preserved.
          state.value = { ...current, pageProps: nextProps };
          nextTick(applyCurrentHead);
          return true;
        }
        state.value = {
          ...current,
          component: markRaw(nextComponent),
          pageProps: nextProps
        };
        nextTick(applyCurrentHead);
        return true;
      };

      if (typeof window !== 'undefined') {
        watch(
          headState,
          () => {
            applyCurrentHead();
          },
          { deep: true }
        );
        watch(
          () => state.value,
          () => {
            nextTick(applyCurrentHead);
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
          applyCurrentHead();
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

      const focusAfterRouteChange = (result: any, targetPathname: string) => {
        Promise.resolve(result).then(
          () => {
            nextTick(() => {
              if (getCurrentLocation().pathname !== targetPathname) return;
              focusRouteDestination();
            });
          },
          () => {}
        );
      };

      const routeToHandler = (input: any) => {
        const win = getWindow();
        const targetLocation = linkToLocation(input);
        if (findMatchingRoute(targetLocation.pathname).is404) {
          return win.location.assign(input);
        }
        const routePathChanged =
          win.location.pathname !== targetLocation.pathname;
        const result = runRouteChange(targetLocation, {
          pushState: true,
          scrollToTop: routePathChanged || !targetLocation.hash
        });
        if (routePathChanged) {
          focusAfterRouteChange(result, targetLocation.pathname);
        }
        return result;
      };

      onMounted(() => {
        applyCurrentHead();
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
          const nextLocation = {
            pathname: win.location.pathname,
            search: win.location.search,
            hash: win.location.hash
          };
          focusAfterRouteChange(
            runRouteChange(nextLocation),
            nextLocation.pathname
          );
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
        applyHotUpdate = null;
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

  return {
    component,
    headState,
    updatePageModule(pageModule: any) {
      return applyHotUpdate ? applyHotUpdate(pageModule) : false;
    }
  };
}
