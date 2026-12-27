// @ts-nocheck
/**
 * @vitest-environment jsdom
 */
'use strict';

import React from 'react';
import { shallow } from 'enzyme';
import { mount } from 'enzyme';
import { Router } from '../src/webpack/router';
import { routeTo } from '@israyyo/batfish/modules/route-to';
import scrollRestorer from '@mapbox/scroll-restorer';
import linkHijacker from '@mapbox/link-hijacker';
import linkToLocation from '@mapbox/link-to-location';
import * as getWindowModule from '../src/webpack/get-window';
import { changePage } from '../src/webpack/change-page';
import { findMatchingRoute } from '../src/webpack/find-matching-route';

vi.mock('@israyyo/batfish/modules/route-to', () => {
  const routeTo = vi.fn();
  routeTo._setRouteToHandler = vi.fn();
  return { routeTo };
});

vi.mock('@israyyo/batfish/modules/prefix-url', () => {
  const prefixUrl = vi.fn();
  prefixUrl._configure = vi.fn();
  return { prefixUrl };
});

vi.mock('batfish-internal/context', () => {
  return {
    batfishContext: {
      selectedConfig: {
        siteBasePath: 'mockSiteBasePath',
        siteOrigin: 'mockSiteOrigin',
        hijackLinks: true,
        manageScrollRestoration: true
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

vi.mock('../src/webpack/change-page', () => {
  return {
    changePage: vi.fn()
  };
});

vi.mock('../src/webpack/find-matching-route', () => {
  return {
    findMatchingRoute: vi.fn()
  };
});

describe('Router', () => {
  let StartingComponent;
  let pageProps;
  let mockWindow;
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
    vi.spyOn(getWindowModule, 'getWindow').mockReturnValue(mockWindow);
  });

  afterEach(() => {
    getWindowModule.getWindow.mockRestore();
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
    expect(scrollRestorer.start).toHaveBeenCalledTimes(1);
    expect(scrollRestorer.start).toHaveBeenCalledWith({ autoRestore: false });
    expect(scrollRestorer.restoreScroll).toHaveBeenCalledTimes(1);
  });

  test('on mount, sets the route handler for routeTo', () => {
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    expect(routeTo._setRouteToHandler).toHaveBeenCalledTimes(1);
    expect(routeTo._setRouteToHandler).toHaveBeenCalledWith(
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
    expect(linkHijacker.hijack).toHaveBeenCalledTimes(1);
    expect(linkHijacker.hijack.mock.calls[0][0]).toHaveProperty('skipFilter');
    expect(linkHijacker.hijack.mock.calls[0][1]).toBe(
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
    expect(changePage).not.toHaveBeenCalled();
    mockWindow.addEventListener.mock.calls[0][1](mockEvent);
    expect(mockEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(changePage).toHaveBeenCalledTimes(1);
    expect(changePage).toHaveBeenCalledWith(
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
    linkToLocation.mockReturnValue({ pathname: '/horse/' });
    findMatchingRoute.mockReturnValue({});
    const instance = wrapper.instance();
    instance.routeTo('foo');
    expect(changePage).toHaveBeenCalledTimes(1);
    expect(changePage).toHaveBeenCalledWith(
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
    linkToLocation.mockReturnValue({ pathname: '/magic/', hash: '#dog' });
    findMatchingRoute.mockReturnValue({});
    const instance = wrapper.instance();
    instance.routeTo('foo');
    expect(changePage).toHaveBeenCalledTimes(1);
    expect(changePage).toHaveBeenCalledWith(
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
    linkHijacker.hijack.mockReturnValue(unhijack);
    scrollRestorer.end = vi.fn();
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
    expect(scrollRestorer.end).toHaveBeenCalledTimes(1);
    expect(routeTo._setRouteToHandler).toHaveBeenLastCalledWith(null);
  });

  test('instance.routeTo redirects for non-Batfish-matching pages', () => {
    const wrapper = mount(
      React.createElement(Router, {
        startingPath: '/magic/',
        startingComponent: StartingComponent,
        pageProps: pageProps
      })
    );
    linkToLocation.mockReturnValue({ pathname: '/not/known/page' });
    findMatchingRoute.mockReturnValue({ is404: true });
    const instance = wrapper.instance();
    instance.routeTo('/not/known/page');
    expect(changePage).not.toHaveBeenCalled();
    expect(mockWindow.location.assign).toHaveBeenCalledTimes(1);
    expect(mockWindow.location.assign).toHaveBeenCalledWith('/not/known/page');
  });
});
