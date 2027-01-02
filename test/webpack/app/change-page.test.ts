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
  const originalDevServer = process.env.DEV_SERVER;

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
    mockfindMatchingRouteModule.mockMatchingRoute.getPage.mockReset();
    mockfindMatchingRouteModule.mockMatchingRoute.getPage.mockResolvedValue(
      mockfindMatchingRouteModule.mockMatchinRoutePageModule
    );
    mock_invokeRouteChangeStartCallbacks.mockReturnValue(Promise.resolve());
    delete process.env.DEV_SERVER;
    vi.spyOn(mockgetWindowModule, 'getWindow').mockReturnValue(mockWindow);
  });

  afterEach(() => {
    if (originalDevServer === undefined) {
      delete process.env.DEV_SERVER;
    } else {
      process.env.DEV_SERVER = originalDevServer;
    }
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

  test('reloads to the target URL once when a production page chunk fails', async () => {
    const storage = new Map<string, string>();
    mockWindow.sessionStorage = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value)
    };
    mockWindow.location.assign = vi.fn();
    const chunkError = new Error('Loading chunk about failed.');
    mockfindMatchingRouteModule.mockMatchingRoute.getPage.mockRejectedValueOnce(
      chunkError
    );
    await expect(
      mockchangePage(
        {
          pathname: '/bar/baz/',
          search: '?a=1',
          hash: '#sec'
        },
        setRouterState,
        { pushState: true }
      )
    ).rejects.toBe(chunkError);
    expect(mockWindow.location.assign).toHaveBeenCalledTimes(1);
    expect(mockWindow.location.assign).toHaveBeenCalledWith(
      '/bar/baz/?a=1#sec'
    );
    expect(mockWindow.history.pushState).not.toHaveBeenCalled();
    expect(setRouterState).not.toHaveBeenCalled();
    expect(mock_invokeRouteChangeStartCallbacks).toHaveBeenCalledTimes(1);
  });

  test('does not reload for errors that are not chunk load failures', async () => {
    const storage = new Map<string, string>();
    mockWindow.sessionStorage = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value)
    };
    mockWindow.location.assign = vi.fn();
    const error = new Error('Unexpected rendering failure');
    mockfindMatchingRouteModule.mockMatchingRoute.getPage.mockRejectedValueOnce(
      error
    );
    await expect(mockchangePage(nextLocation, setRouterState)).rejects.toBe(
      error
    );
    expect(mockWindow.location.assign).not.toHaveBeenCalled();
    expect(setRouterState).not.toHaveBeenCalled();
  });

  test('waits for the dev overlay to clear, then retries the failed chunk once', async () => {
    process.env.DEV_SERVER = 'true';
    let overlayListener: ((event: any) => void) | undefined;
    mockWindow.addEventListener = vi.fn((type: string, listener: any) => {
      if (type === 'batfish:dev-overlay') overlayListener = listener;
    });
    mockWindow.removeEventListener = vi.fn();
    mockWindow.document = {
      documentElement: { classList: { contains: () => false } },
      getElementById: () => null
    };
    mockfindMatchingRouteModule.mockMatchingRoute.getPage.mockRejectedValueOnce(
      new Error('Loading chunk about failed.')
    );

    const result = mockchangePage(nextLocation, setRouterState, {
      pushState: true
    });
    await vi.waitFor(() => {
      expect(mockWindow.addEventListener).toHaveBeenCalledTimes(1);
    });
    expect(
      mockfindMatchingRouteModule.mockMatchingRoute.getPage
    ).toHaveBeenCalledTimes(1);
    expect(setRouterState).not.toHaveBeenCalled();
    expect(mock_invokeRouteChangeStartCallbacks).toHaveBeenCalledTimes(1);

    overlayListener!({ detail: { visible: true } });
    expect(
      mockfindMatchingRouteModule.mockMatchingRoute.getPage
    ).toHaveBeenCalledTimes(1);
    overlayListener!({ detail: { visible: false } });
    await result;

    expect(
      mockfindMatchingRouteModule.mockMatchingRoute.getPage
    ).toHaveBeenCalledTimes(2);
    expect(mock_invokeRouteChangeStartCallbacks).toHaveBeenCalledTimes(1);
    expect(setRouterState).toHaveBeenCalledTimes(1);
    expect(mockWindow.history.pushState).toHaveBeenCalledWith(
      {},
      null,
      '/bar/baz/'
    );
    expect(mockWindow.removeEventListener).toHaveBeenCalled();
  });

  test('cancels a pending dev recovery when another navigation starts', async () => {
    process.env.DEV_SERVER = 'true';
    mockWindow.addEventListener = vi.fn();
    mockWindow.removeEventListener = vi.fn();
    mockWindow.document = {
      documentElement: { classList: { contains: () => false } },
      getElementById: () => null
    };
    const chunkError = new Error('Loading chunk about failed.');
    mockfindMatchingRouteModule.mockMatchingRoute.getPage.mockRejectedValueOnce(
      chunkError
    );

    const first = mockchangePage(nextLocation, setRouterState);
    const firstAssertion = expect(first).rejects.toBe(chunkError);
    await vi.waitFor(() => {
      expect(mockWindow.addEventListener).toHaveBeenCalledTimes(1);
    });
    await mockchangePage(nextLocation, setRouterState);
    await firstAssertion;

    expect(setRouterState).toHaveBeenCalledTimes(1);
    expect(mockWindow.removeEventListener).toHaveBeenCalled();
    expect(
      mockfindMatchingRouteModule.mockMatchingRoute.getPage
    ).toHaveBeenCalledTimes(2);
  });

  test('does not wait for the dev overlay on non-chunk errors', async () => {
    process.env.DEV_SERVER = 'true';
    mockWindow.addEventListener = vi.fn();
    const error = new Error('Boom');
    mockfindMatchingRouteModule.mockMatchingRoute.getPage.mockRejectedValueOnce(
      error
    );
    await expect(mockchangePage(nextLocation, setRouterState)).rejects.toBe(
      error
    );
    expect(mockWindow.addEventListener).not.toHaveBeenCalled();
    expect(setRouterState).not.toHaveBeenCalled();
  });
});
