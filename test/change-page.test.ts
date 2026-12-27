// @ts-nocheck
'use strict';

import scrollRestorer from '@mapbox/scroll-restorer';
import { changePage } from '../src/webpack/change-page';
import * as findMatchingRouteModule from '../src/webpack/find-matching-route';
import { scrollToFragment } from '../src/webpack/scroll-to-fragment';
import { _invokeRouteChangeStartCallbacks } from '@israyyo/batfish/modules/route-change-listeners';
import { _invokeRouteChangeEndCallbacks } from '@israyyo/batfish/modules/route-change-listeners';
import * as getWindowModule from '../src/webpack/get-window';

vi.mock('../src/webpack/scroll-to-fragment', () => {
  return {
    scrollToFragment: vi.fn()
  };
});

vi.mock('../src/webpack/get-current-location', () => {
  return {
    getCurrentLocation: vi.fn(() => ({
      pathname: '/current/location/',
      hash: '',
      search: ''
    }))
  };
});

vi.mock('../src/webpack/find-matching-route', () => {
  const mock = {};
  mock.mockMatchinRoutePageModule = {
    component: {},
    props: {}
  };
  mock.mockMatchingRoute = {
    path: '/bar/baz/',
    getPage: vi.fn(() => Promise.resolve(mock.mockMatchinRoutePageModule))
  };
  mock.findMatchingRoute = vi.fn(() => mock.mockMatchingRoute);
  return mock;
});

vi.mock('@israyyo/batfish/modules/route-change-listeners', () => {
  return {
    _invokeRouteChangeStartCallbacks: vi.fn(() => Promise.resolve()),
    _invokeRouteChangeEndCallbacks: vi.fn(() => Promise.resolve())
  };
});

vi.mock('@mapbox/scroll-restorer', () => {
  return {
    default: {
      start: vi.fn(),
      restoreScroll: vi.fn(),
      getSavedScroll: vi.fn(() => null)
    }
  };
});

describe('changePage', () => {
  let mockWindow;
  let setRouterState;
  let nextLocation;

  beforeEach(() => {
    setRouterState = vi.fn();
    nextLocation = {
      pathname: '/bar/baz/',
      hash: '',
      search: ''
    };
    mockWindow = {
      location: {
        pathname: '/foo/',
        hash: '',
        search: ''
      },
      history: {
        pushState: vi.fn()
      },
      scrollTo: vi.fn()
    };
    vi.spyOn(getWindowModule, 'getWindow').mockReturnValue(mockWindow);
  });

  afterEach(() => {
    getWindowModule.getWindow.mockRestore();
  });

  test('finds the matching route', () => {
    return changePage(nextLocation, setRouterState).then(() => {
      expect(findMatchingRouteModule.findMatchingRoute).toHaveBeenCalledTimes(
        1
      );
      expect(findMatchingRouteModule.findMatchingRoute).toHaveBeenCalledWith(
        '/bar/baz/'
      );
    });
  });

  test('invokes change-start callbacks right away', () => {
    const result = changePage(nextLocation, setRouterState);
    expect(_invokeRouteChangeStartCallbacks).toHaveBeenCalledTimes(1);
    expect(_invokeRouteChangeStartCallbacks).toHaveBeenCalledWith('/bar/baz/');
    expect(_invokeRouteChangeEndCallbacks).toHaveBeenCalledTimes(0);
    return result;
  });

  test('allows change-start callbacks to delay resolution', () =>
    new Promise((done) => {
      vi.useFakeTimers();
      const wait = new Promise((resolve) => {
        setTimeout(resolve, 500);
      });
      _invokeRouteChangeStartCallbacks.mockReturnValue(wait);
      changePage(nextLocation, setRouterState);
      vi.advanceTimersByTime(400);
      expect(setRouterState).not.toHaveBeenCalled();
      vi.runAllTimers();
      process.nextTick(() => {
        expect(setRouterState).toHaveBeenCalled();
        vi.useRealTimers();
        done();
      });
    }));

  test('does not invoke pushState if not instructed to', () => {
    return changePage(nextLocation, setRouterState).then(() => {
      expect(mockWindow.history.pushState).not.toHaveBeenCalled();
    });
  });

  test('invokes pushState if instructed to', () => {
    return changePage(nextLocation, setRouterState, {
      pushState: true
    }).then(() => {
      expect(mockWindow.history.pushState).toHaveBeenCalledWith(
        {},
        null,
        '/bar/baz/'
      );
    });
  });

  test('invokes setRouterState', () => {
    return changePage(nextLocation, setRouterState).then(() => {
      expect(setRouterState).toHaveBeenCalledWith(
        {
          path: '/bar/baz/',
          PageComponent:
            findMatchingRouteModule.mockMatchinRoutePageModule.component,
          pageProps: findMatchingRouteModule.mockMatchinRoutePageModule.props,
          location: {
            pathname: '/current/location/',
            hash: '',
            search: ''
          }
        },
        expect.any(Function)
      );
    });
  });

  test('setRouterState callback does not scroll to top unless instructed to', () => {
    return changePage(nextLocation, setRouterState).then(() => {
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      expect(scrollRestorer.restoreScroll).not.toHaveBeenCalled();
    });
  });

  test('setRouterState callback does scroll to top if instructed to', () => {
    return changePage(nextLocation, setRouterState, {
      scrollToTop: true
    }).then(() => {
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).toHaveBeenCalledWith(0, 0);
      expect(scrollRestorer.restoreScroll).not.toHaveBeenCalled();
    });
  });

  test('setRouterState callback restores saved scroll', () => {
    scrollRestorer.getSavedScroll.mockReturnValue({});
    return changePage(nextLocation, setRouterState).then(() => {
      expect(scrollRestorer.restoreScroll).not.toHaveBeenCalled();
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      expect(scrollRestorer.restoreScroll).toHaveBeenCalled();
    });
  });

  test('setRouterState scrolls to fragment if there is a hash', () => {
    nextLocation = {
      hash: '#foo'
    };
    scrollRestorer.getSavedScroll.mockReturnValue({});
    return changePage(nextLocation, setRouterState).then(() => {
      expect(scrollRestorer.restoreScroll).not.toHaveBeenCalled();
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      expect(scrollRestorer.restoreScroll).not.toHaveBeenCalled();
    });
  });

  test('setRouterState callback does not restore scroll if none is saved', () => {
    scrollRestorer.getSavedScroll.mockReturnValue(null);
    return changePage(nextLocation, setRouterState).then(() => {
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      expect(scrollRestorer.restoreScroll).not.toHaveBeenCalled();
      expect(scrollToFragment).not.toHaveBeenCalled();
    });
  });

  test('setRouterState callback invokes change-end callbacks', () => {
    return changePage(nextLocation, setRouterState).then(() => {
      expect(_invokeRouteChangeEndCallbacks).not.toHaveBeenCalled();
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(_invokeRouteChangeEndCallbacks).toHaveBeenCalledWith('/bar/baz/');
    });
  });

  test('setRouterState callback invokes onFinish callback', () => {
    const onFinish = vi.fn();
    return changePage(nextLocation, setRouterState, {}, onFinish).then(() => {
      expect(onFinish).not.toHaveBeenCalled();
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(onFinish).toHaveBeenCalledWith();
    });
  });

  test('pushes search before hash in the URL', () => {
    const locationWithBoth = {
      pathname: '/bar/baz/',
      search: '?a=1',
      hash: '#sec'
    };
    return changePage(locationWithBoth, setRouterState, {
      pushState: true
    }).then(() => {
      expect(mockWindow.history.pushState).toHaveBeenCalledWith(
        {},
        null,
        '/bar/baz/?a=1#sec'
      );
    });
  });
});
