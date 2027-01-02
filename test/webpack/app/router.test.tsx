/**
 * @vitest-environment jsdom
 */
'use strict';

import React from 'react';
import { shallow } from 'enzyme';
import { mount } from 'enzyme';
import { Router } from '../../../packages/webpack/src/app/routing/router';
import { routeTo } from '@israyyo/batfish/modules/route-to';
import scrollRestorer from '@mapbox/scroll-restorer';
import linkHijacker from '@mapbox/link-hijacker';
import linkToLocation from '@mapbox/link-to-location';
import * as getWindowModule from '../../../packages/webpack/src/app/routing/get-window';
import { changePage } from '../../../packages/webpack/src/app/routing/change-page';
import { findMatchingRoute } from '../../../packages/webpack/src/app/routing/find-matching-route';
import { withLocation } from '../../../packages/webpack/src/public/with-location';
import { asMock } from '../../test-util/mock';
const mockrouteTo = asMock(routeTo);
const mockscrollRestorer = asMock(scrollRestorer);
const mocklinkHijacker = asMock(linkHijacker);
const mocklinkToLocation = asMock(linkToLocation);
const mockgetWindowModule = asMock(getWindowModule);
const mockchangePage = asMock(changePage);
const mockfindMatchingRoute = asMock(findMatchingRoute);

vi.mock('@israyyo/batfish/modules/route-to', () => {
  const routeTo: any = vi.fn();
  routeTo._setRouteToHandler = vi.fn();
  return { routeTo };
});

vi.mock('@israyyo/batfish/modules/prefix-url', () => {
  const prefixUrl: any = vi.fn();
  prefixUrl._configure = vi.fn();
  return { prefixUrl };
});

vi.mock('batfish-internal/context', () => {
  return {
    batfishContext: {
      selectedConfig: {
        base: 'mockSiteBasePath',
        origin: 'mockSiteOrigin',
        router: {
          links: true,
          prefetch: true,
          progress: false,
          scrollRestoration: true
        }
      }
    }
  };
});

vi.mock('@mapbox/scroll-restorer', () => {
  return {
    default: {
      start: vi.fn(),
      restoreScroll: vi.fn(),
      getSavedScroll: vi.fn()
    }
  };
});

vi.mock('@mapbox/link-hijacker', () => {
  return {
    default: {
      hijack: vi.fn()
    }
  };
});

vi.mock('@mapbox/link-to-location', () => {
  return { default: vi.fn() };
});

vi.mock('../../../packages/webpack/src/app/routing/change-page', () => {
  return {
    changePage: vi.fn()
  };
});

vi.mock('../../../packages/webpack/src/app/routing/find-matching-route', () => {
  return {
    findMatchingRoute: vi.fn()
  };
});

describe('Router', () => {
  let StartingComponent: any;
  let pageProps: any;
  let mockWindow: any;
  beforeEach(() => {
    StartingComponent = function StartingComponent() {
      return <div>magic</div>;
    };
    StartingComponent.displayName = 'StartingComponent';
    pageProps = { isMagic: true };
    mockWindow = {
      location: {
        pathname: '/magic/',
        hash: '',
        search: '',
        assign: vi.fn()
      },
      addEventListener: vi.fn()
    };
    vi.spyOn(mockgetWindowModule, 'getWindow').mockReturnValue(mockWindow);
  });

  afterEach(() => {
    mockgetWindowModule.getWindow.mockRestore();
  });

  test('provides the current location through React context to withLocation components', () => {
    const LocationPage = withLocation(function LocationPage({ location }: any) {
      return <span id="with-location-path">{location.pathname}</span>;
    });
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: LocationPage,
        pageProps: pageProps
      })
    );
    expect(wrapper.find('#with-location-path').text()).toBe('/magic/');
    expect(LocationPage.WrappedComponent).toBeTruthy();
  });

  test('renders the initial page without a window', () => {
    const wrapper = shallow(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    expect(wrapper).toMatchSnapshot();
  });

  test('renders the initial page with a window passes current location details', () => {
    mockWindow.location.search = '?foo=bar';
    mockWindow.location.hash = '#grr';
    const wrapper = shallow(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    expect(wrapper).toMatchSnapshot();
  });

  test('on mount, starts the scroll restorer and tries to restore prior scroll', () => {
    mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    expect(mockscrollRestorer.start).toHaveBeenCalledTimes(1);
    expect(mockscrollRestorer.start).toHaveBeenCalledWith({
      autoRestore: false
    });
    expect(mockscrollRestorer.restoreScroll).toHaveBeenCalledTimes(1);
  });

  test('on mount, sets the route handler for routeTo', () => {
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    expect(mockrouteTo._setRouteToHandler).toHaveBeenCalledTimes(1);
    expect(mockrouteTo._setRouteToHandler).toHaveBeenCalledWith(
      wrapper.instance().routeTo
    );
  });

  test('on mount, initializes link hijacking', () => {
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    expect(mocklinkHijacker.hijack).toHaveBeenCalledTimes(1);
    expect(mocklinkHijacker.hijack.mock.calls[0][0]).toHaveProperty(
      'skipFilter'
    );
    expect(mocklinkHijacker.hijack.mock.calls[0][1]).toBe(
      wrapper.instance().routeTo
    );
  });

  test('on mount, adds a popstate listener that changes pages', () => {
    mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    expect(mockWindow.addEventListener).toHaveBeenCalledTimes(1);
    expect(mockWindow.addEventListener.mock.calls[0][0]).toBe('popstate');

    mockWindow.location = {
      pathname: '/magic/',
      search: '?foo=bar',
      hash: '#baz'
    };
    const mockEvent = {
      preventDefault: vi.fn()
    };
    expect(mockEvent.preventDefault).not.toHaveBeenCalled();
    expect(mockchangePage).not.toHaveBeenCalled();
    mockWindow.addEventListener.mock.calls[0][1](mockEvent);
    expect(mockEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(mockchangePage).toHaveBeenCalledTimes(1);
    expect(mockchangePage).toHaveBeenCalledWith(
      {
        hash: '#baz',
        pathname: '/magic/',
        search: '?foo=bar'
      },
      expect.any(Function)
    );
  });

  test('on mount, resets the location state to capture hash and search', () => {
    const wrapper = shallow(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    expect(wrapper.find('StartingComponent').props().location).toEqual({
      pathname: '/magic/',
      search: '',
      hash: ''
    });

    mockWindow.location = {
      pathname: '/magic/',
      search: '?foo=bar',
      hash: '#baz'
    };
    wrapper.instance().componentDidMount();
    wrapper.update();
    expect(wrapper.find('StartingComponent').props().location).toEqual({
      pathname: '/magic/',
      search: '?foo=bar',
      hash: '#baz'
    });
  });

  test('instance.routeTo changes pages programmatically for Batfish-matching routes', () => {
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    mocklinkToLocation.mockReturnValue({ pathname: '/horse/' });
    mockfindMatchingRoute.mockReturnValue({});
    const instance = wrapper.instance();
    instance.routeTo('foo');
    expect(mockchangePage).toHaveBeenCalledTimes(1);
    expect(mockchangePage).toHaveBeenCalledWith(
      { pathname: '/horse/' },
      expect.any(Function),
      {
        pushState: true,
        scrollToTop: true
      }
    );
  });

  test('instance.routeTo does not reset scroll after changing pages if pathname has not changed and there is a hash in the next URL', () => {
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    mocklinkToLocation.mockReturnValue({ pathname: '/magic/', hash: '#dog' });
    mockfindMatchingRoute.mockReturnValue({});
    const instance = wrapper.instance();
    instance.routeTo('foo');
    expect(mockchangePage).toHaveBeenCalledTimes(1);
    expect(mockchangePage).toHaveBeenCalledWith(
      { pathname: '/magic/', hash: '#dog' },
      expect.any(Function),
      {
        pushState: true,
        scrollToTop: false
      }
    );
  });

  test('on unmount, cleans up listeners and routeTo handler', () => {
    mockWindow.removeEventListener = vi.fn();
    const unhijack = vi.fn();
    mocklinkHijacker.hijack.mockReturnValue(unhijack);
    mockscrollRestorer.end = vi.fn();
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    wrapper.unmount();
    expect(mockWindow.removeEventListener).toHaveBeenCalledWith(
      'popstate',
      expect.any(Function)
    );
    expect(unhijack).toHaveBeenCalledTimes(1);
    expect(mockscrollRestorer.end).toHaveBeenCalledTimes(1);
    expect(mockrouteTo._setRouteToHandler).toHaveBeenLastCalledWith(null);
  });

  test('prefetchRoute warms a matched route chunk once', async () => {
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    const getPage = vi.fn(() => Promise.resolve({}));
    mockfindMatchingRoute.mockReturnValue({ path: '/horse/', getPage });
    const instance = wrapper.instance();
    instance.prefetchRoute('/horse/');
    instance.prefetchRoute('/horse/');
    await Promise.resolve();
    await Promise.resolve();
    expect(getPage).toHaveBeenCalledTimes(1);
  });

  test('prefetchRoute ignores unknown routes and retries failed prefetches', async () => {
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    const instance = wrapper.instance();
    mockfindMatchingRoute.mockReturnValue({ is404: true });
    instance.prefetchRoute('/missing/');
    expect(mockfindMatchingRoute).toHaveBeenCalledWith('/missing/');

    const getPage = vi
      .fn()
      .mockReturnValueOnce(Promise.reject(new Error('offline')))
      .mockReturnValueOnce(Promise.resolve({}));
    mockfindMatchingRoute.mockReturnValue({ path: '/retry/', getPage });
    instance.prefetchRoute('/retry/');
    await Promise.resolve();
    await Promise.resolve();
    instance.prefetchRoute('/retry/');
    await Promise.resolve();
    await Promise.resolve();
    expect(getPage).toHaveBeenCalledTimes(2);
  });

  test('instance.routeTo redirects for non-Batfish-matching pages', () => {
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    mocklinkToLocation.mockReturnValue({ pathname: '/not/known/page' });
    mockfindMatchingRoute.mockReturnValue({ is404: true });
    const instance = wrapper.instance();
    instance.routeTo('/not/known/page');
    expect(mockchangePage).not.toHaveBeenCalled();
    expect(mockWindow.location.assign).toHaveBeenCalledTimes(1);
    expect(mockWindow.location.assign).toHaveBeenCalledWith('/not/known/page');
  });
});
