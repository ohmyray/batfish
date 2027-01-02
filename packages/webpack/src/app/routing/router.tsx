import React from 'react';
import PropTypes from 'prop-types';
import linkHijacker from '@mapbox/link-hijacker';
import scrollRestorer from '@mapbox/scroll-restorer';
import linkToLocation from '@mapbox/link-to-location';
import querySelectorContainsNode from '@mapbox/query-selector-contains-node';
import { batfishContext } from 'batfish-internal/context';
import { LocationContext } from '../../public/with-location';
import { routeTo } from '@israyyo/batfish/modules/route-to';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { findMatchingRoute } from './find-matching-route';
import { scrollToFragment } from './scroll-to-fragment';
import { getWindow } from './get-window';
import { changePage } from './change-page';
import { getCurrentLocation } from './get-current-location';
import { setupLinkPrefetch } from './prefetch-links';
import {
  createRouteProgress,
  type RouteProgressController
} from './route-progress';
import type { BatfishLocation } from '@israyyo/batfish-types';

const { base, origin, router } = batfishContext.selectedConfig;
const {
  scrollRestoration: manageScrollRestoration,
  links: hijackLinks,
  prefetch: prefetchLinks,
  progress: routeProgress
} = router;

// See explanation for this weirdness in prefix-url.js.
// This happens outside the component lifecycle so it can be used during
// rendering of HTML.
prefixUrl._configure(base, origin);

class Router extends React.PureComponent<any, any> {
  _popstateHandler: any = null;
  _unhijackLinks: any = null;
  _unprefetchLinks: any = null;
  _prefetchedPaths: Set<string> = new Set();
  _routeProgress: RouteProgressController | null = null;
  _scrollRestorerStarted = false;
  constructor(props: Record<string, any>) {
    super(props);
    const location: BatfishLocation = {
      pathname: this.props.startingPath
    };
    if (typeof window !== 'undefined') {
      const win = getWindow();
      location.search = win.location.search;
      location.hash = win.location.hash;
    }
    this.state = {
      path: this.props.startingPath,
      PageComponent: this.props.startingComponent,
      pageProps: this.props.startingProps,
      location,
      _startingComponent: this.props.startingComponent,
      _startingProps: this.props.startingProps
    };
  }

  static getDerivedStateFromProps(nextProps: Record<string, any>, state: any) {
    // HMR can replace the page module without remounting the application.
    if (
      nextProps.startingComponent !== state._startingComponent ||
      nextProps.startingProps !== state._startingProps
    ) {
      return {
        PageComponent: nextProps.startingComponent,
        pageProps: nextProps.startingProps,
        _startingComponent: nextProps.startingComponent,
        _startingProps: nextProps.startingProps
      };
    }
    return null;
  }

  componentDidMount() {
    if (manageScrollRestoration) {
      scrollRestorer.start({ autoRestore: false });
      this._scrollRestorerStarted = true;
    }

    const win = getWindow();
    if (!win.location.hash && manageScrollRestoration) {
      scrollRestorer.restoreScroll();
    } else {
      scrollToFragment();
    }

    if (routeProgress) {
      this._routeProgress = createRouteProgress();
    }
    routeTo._setRouteToHandler(this.routeTo);
    this._popstateHandler = (event: any) => {
      event.preventDefault();
      this.runRouteChange(
        {
          pathname: win.location.pathname,
          search: win.location.search,
          hash: win.location.hash
        },
        this.setState.bind(this)
      );
    };
    win.addEventListener('popstate', this._popstateHandler);

    if (hijackLinks) {
      this._unhijackLinks = linkHijacker.hijack(
        {
          skipFilter: (link: any) =>
            querySelectorContainsNode('[data-batfish-no-hijack]', link)
        },
        this.routeTo
      );
      if (prefetchLinks) {
        this._unprefetchLinks = setupLinkPrefetch(this.prefetchRoute);
      }
    }

    const currentLocation = getCurrentLocation();
    const prev = this.state.location;
    if (
      prev.pathname !== currentLocation.pathname ||
      prev.hash !== currentLocation.hash ||
      prev.search !== currentLocation.search
    ) {
      this.setState({ location: currentLocation });
    }
  }

  componentWillUnmount() {
    const win = getWindow();
    if (this._popstateHandler) {
      win.removeEventListener?.('popstate', this._popstateHandler);
      this._popstateHandler = null;
    }
    if (typeof this._unhijackLinks === 'function') {
      this._unhijackLinks();
      this._unhijackLinks = null;
    }
    if (typeof this._unprefetchLinks === 'function') {
      this._unprefetchLinks();
      this._unprefetchLinks = null;
    }
    if (this._routeProgress) {
      this._routeProgress.destroy();
      this._routeProgress = null;
    }
    if (
      this._scrollRestorerStarted &&
      typeof scrollRestorer.end === 'function'
    ) {
      scrollRestorer.end();
      this._scrollRestorerStarted = false;
    }
    routeTo._setRouteToHandler(null);
  }

  // Warm the async page chunk for a matched route without navigating.
  prefetchRoute = (pathname: string) => {
    if (this._prefetchedPaths.has(pathname)) return;
    const matchingRoute = findMatchingRoute(pathname);
    if (matchingRoute.is404 || matchingRoute.path === this.state.path) return;
    this._prefetchedPaths.add(pathname);
    if (this._prefetchedPaths.size > 500) {
      const oldest = this._prefetchedPaths.values().next().value;
      if (oldest !== undefined) this._prefetchedPaths.delete(oldest);
    }
    let pagePromise;
    try {
      pagePromise = matchingRoute.getPage();
    } catch {
      this._prefetchedPaths.delete(pathname);
      return;
    }
    Promise.resolve(pagePromise).catch(() => {
      this._prefetchedPaths.delete(pathname);
    });
  };

  runRouteChange = (nextLocation: any, setState: any, options?: any): any => {
    const progress = this._routeProgress;
    if (progress) progress.start();
    const result = options
      ? changePage(nextLocation, setState, options)
      : changePage(nextLocation, setState);
    if (progress) {
      Promise.resolve(result).then(
        () => progress.done(),
        () => progress.done()
      );
    }
    return result;
  };

  // Converts input to a location object.
  // If it matches a route, go there dynamically and scroll to the top of the viewport.
  // If it doesn't match a route, go there non-dynamically.
  routeTo = (input: any) => {
    const win = getWindow();
    const targetLocation = linkToLocation(input);
    if (findMatchingRoute(targetLocation.pathname).is404) {
      return win.location.assign(input);
    }
    this.runRouteChange(targetLocation, this.setState.bind(this), {
      pushState: true,
      scrollToTop:
        win.location.pathname !== targetLocation.pathname ||
        !targetLocation.hash
    });
  };

  render() {
    const { PageComponent } = this.state;
    if (!PageComponent) return null;

    const page = (
      <PageComponent location={this.state.location} {...this.state.pageProps} />
    );
    if (!LocationContext) return page;

    return (
      <LocationContext.Provider value={this.state.location}>
        {page}
      </LocationContext.Provider>
    );
  }
}

// React 15 has no createContext API. Only expose the legacy context hooks on
// that version so React 16.3+ never triggers its legacy-context warnings.
if (!LocationContext) {
  (Router.prototype as any).getChildContext = function (this: any) {
    return { location: this.state.location };
  };
  (Router as any).childContextTypes = {
    location: PropTypes.shape({
      pathname: PropTypes.string.isRequired,
      hash: PropTypes.string,
      search: PropTypes.string
    }).isRequired
  };
}

export { Router };
