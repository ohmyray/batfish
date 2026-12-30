import scrollRestorer from '@mapbox/scroll-restorer';
import { changePage } from '../../../packages/webpack/src/app/routing/change-page';
import * as findMatchingRouteModule from '../../../packages/webpack/src/app/routing/find-matching-route';
import { scrollToFragment } from '../../../packages/webpack/src/app/routing/scroll-to-fragment';
import { _invokeRouteChangeStartCallbacks } from '@israyyo/batfish/modules/route-change-listeners';
import { _invokeRouteChangeEndCallbacks } from '@israyyo/batfish/modules/route-change-listeners';
import * as getWindowModule from '../../../packages/webpack/src/app/routing/get-window';
import { asMock } from '../../test-util/mock';
const mockchangePage = asMock(changePage);
const mockscrollRestorer = asMock(scrollRestorer);
const mockfindMatchingRouteModule = asMock(findMatchingRouteModule);
const mockscrollToFragment = asMock(scrollToFragment);
const mock_invokeRouteChangeStartCallbacks = asMock(
  _invokeRouteChangeStartCallbacks
);
const mock_invokeRouteChangeEndCallbacks = asMock(
  _invokeRouteChangeEndCallbacks
);
const mockgetWindowModule = asMock(getWindowModule);

vi.mock('../../../packages/webpack/src/app/routing/scroll-to-fragment', () => {
  return {
    scrollToFragment: vi.fn()
  };
});

vi.mock(
  '../../../packages/webpack/src/app/routing/get-current-location',
  () => {
    return {
      getCurrentLocation: vi.fn(() => ({
        pathname: '/current/location/',
        hash: '',
        search: ''
      }))
    };
  }
);

vi.mock('../../../packages/webpack/src/app/routing/find-matching-route', () => {
  const mock: any = {};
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
  let mockWindow: any;
  let setRouterState: any;
  let nextLocation: any;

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
    vi.spyOn(mockgetWindowModule, 'getWindow').mockReturnValue(mockWindow);
  });

  afterEach(() => {
    mockgetWindowModule.getWindow.mockRestore();
  });

  test('finds the matching route', () => {
    return mockchangePage(nextLocation, setRouterState).then(() => {
      expect(
        mockfindMatchingRouteModule.findMatchingRoute
      ).toHaveBeenCalledTimes(1);
      expect(
        mockfindMatchingRouteModule.findMatchingRoute
      ).toHaveBeenCalledWith('/bar/baz/');
    });
  });

  test('invokes change-start callbacks right away', () => {
    const result = mockchangePage(nextLocation, setRouterState);
    expect(mock_invokeRouteChangeStartCallbacks).toHaveBeenCalledTimes(1);
    expect(mock_invokeRouteChangeStartCallbacks).toHaveBeenCalledWith(
      '/bar/baz/'
    );
    expect(mock_invokeRouteChangeEndCallbacks).toHaveBeenCalledTimes(0);
    return result;
  });

  test('allows change-start callbacks to delay resolution', () =>
    new Promise((done: (value?: unknown) => void) => {
      vi.useFakeTimers();
      const wait = new Promise((resolve) => {
        setTimeout(resolve, 500);
      });
      mock_invokeRouteChangeStartCallbacks.mockReturnValue(wait);
      mockchangePage(nextLocation, setRouterState);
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
    return mockchangePage(nextLocation, setRouterState).then(() => {
      expect(mockWindow.history.pushState).not.toHaveBeenCalled();
    });
  });

  test('invokes pushState if instructed to', () => {
    return mockchangePage(nextLocation, setRouterState, {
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
    return mockchangePage(nextLocation, setRouterState).then(() => {
      expect(setRouterState).toHaveBeenCalledWith(
        {
          path: '/bar/baz/',
          PageComponent:
            mockfindMatchingRouteModule.mockMatchinRoutePageModule.component,
          pageProps:
            mockfindMatchingRouteModule.mockMatchinRoutePageModule.props,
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
    return mockchangePage(nextLocation, setRouterState).then(() => {
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      expect(mockscrollRestorer.restoreScroll).not.toHaveBeenCalled();
    });
  });

  test('setRouterState callback does scroll to top if instructed to', () => {
    return mockchangePage(nextLocation, setRouterState, {
      scrollToTop: true
    }).then(() => {
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).toHaveBeenCalledWith(0, 0);
      expect(mockscrollRestorer.restoreScroll).not.toHaveBeenCalled();
    });
  });

  test('setRouterState callback restores saved scroll', () => {
    mockscrollRestorer.getSavedScroll.mockReturnValue({});
    return mockchangePage(nextLocation, setRouterState).then(() => {
      expect(mockscrollRestorer.restoreScroll).not.toHaveBeenCalled();
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      expect(mockscrollRestorer.restoreScroll).toHaveBeenCalled();
    });
  });

  test('setRouterState scrolls to fragment if there is a hash', () => {
    nextLocation = {
      hash: '#foo'
    };
    mockscrollRestorer.getSavedScroll.mockReturnValue({});
    return mockchangePage(nextLocation, setRouterState).then(() => {
      expect(mockscrollRestorer.restoreScroll).not.toHaveBeenCalled();
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      expect(mockscrollRestorer.restoreScroll).not.toHaveBeenCalled();
    });
  });

  test('setRouterState callback does not restore scroll if none is saved', () => {
    mockscrollRestorer.getSavedScroll.mockReturnValue(null);
    return mockchangePage(nextLocation, setRouterState).then(() => {
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mockWindow.scrollTo).not.toHaveBeenCalled();
      expect(mockscrollRestorer.restoreScroll).not.toHaveBeenCalled();
      expect(mockscrollToFragment).not.toHaveBeenCalled();
    });
  });

  test('setRouterState callback invokes change-end callbacks', () => {
    return mockchangePage(nextLocation, setRouterState).then(() => {
      expect(mock_invokeRouteChangeEndCallbacks).not.toHaveBeenCalled();
      const callback = setRouterState.mock.calls[0][1];
      callback();
      expect(mock_invokeRouteChangeEndCallbacks).toHaveBeenCalledWith(
        '/bar/baz/'
      );
    });
  });

  test('setRouterState callback invokes onFinish callback', () => {
    const onFinish = vi.fn();
    return mockchangePage(nextLocation, setRouterState, {}, onFinish).then(
      () => {
        expect(onFinish).not.toHaveBeenCalled();
        const callback = setRouterState.mock.calls[0][1];
        callback();
        expect(onFinish).toHaveBeenCalledWith();
      }
    );
  });

  test('pushes search before hash in the URL', () => {
    const locationWithBoth = {
      pathname: '/bar/baz/',
      search: '?a=1',
      hash: '#sec'
    };
    return mockchangePage(locationWithBoth, setRouterState, {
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
