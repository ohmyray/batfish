import {
  normaliseHmrRoute,
  reloadForHmrRoutes,
  setupBatfishHmr
} from '../../../packages/webpack/src/render/hmr-client';

function createWindow(pathname = '/about/') {
  const reload = vi.fn();
  const win: any = {
    location: { pathname, reload },
    __batfishHmrHandler: undefined
  };
  vi.stubGlobal('window', win);
  return { win, reload };
}

describe('hmr client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  test('normalises route paths', () => {
    expect(normaliseHmrRoute('/about/index.html')).toBe('/about');
    expect(normaliseHmrRoute('/about/?q=1#x')).toBe('/about');
    expect(normaliseHmrRoute('///')).toBe('/');
    expect(normaliseHmrRoute('')).toBe('/');
  });

  test('reloads only matching routes', () => {
    const { reload } = createWindow('/about/');
    reloadForHmrRoutes(['/']);
    expect(reload).not.toHaveBeenCalled();
    reloadForHmrRoutes(['/about/index.html']);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test('applies hot updates and refreshes the mounted app', async () => {
    const { win, reload } = createWindow('/about/');
    const hot = {
      status: vi.fn(() => 'idle'),
      check: vi.fn(() => Promise.resolve([]))
    };
    const refresh = vi.fn(() => Promise.resolve());
    setupBatfishHmr({ hot, refresh });
    expect(win.__batfishHmrHandler).toBeTypeOf('function');

    win.__batfishHmrHandler({ hash: 'abc', routes: ['/about/'] });
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(hot.check).toHaveBeenCalledWith(true);
    expect(reload).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test('queues notifications while an update is running', async () => {
    const { win, reload } = createWindow('/about/');
    let release!: (value: unknown) => void;
    const hot = {
      status: vi.fn(() => 'idle'),
      check: vi.fn(
        () =>
          new Promise((resolve) => {
            release = resolve;
          })
      )
    };
    const refresh = vi.fn();
    setupBatfishHmr({ hot, refresh });
    win.__batfishHmrHandler({ hash: 'one' });
    win.__batfishHmrHandler({ hash: 'two' });
    expect(hot.check).toHaveBeenCalledTimes(1);

    release([]);
    await vi.waitFor(() => expect(hot.check).toHaveBeenCalledTimes(2));
    release([]);
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));
    expect(reload).not.toHaveBeenCalled();
  });

  test('falls back to route-scoped reload when no hot update exists', async () => {
    const { win, reload } = createWindow('/about/');
    const hot = { status: vi.fn(() => 'idle'), check: vi.fn(() => null) };
    const refresh = vi.fn();
    setupBatfishHmr({ hot, refresh });
    win.__batfishHmrHandler({ routes: ['/about/'] });
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(refresh).not.toHaveBeenCalled();
  });

  test('reloads the affected route when applying the update throws', async () => {
    const { win, reload } = createWindow('/about/');
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const hot = {
      status: vi.fn(() => 'idle'),
      check: vi.fn(() => Promise.reject(new Error('boom')))
    };
    setupBatfishHmr({ hot, refresh: vi.fn() });
    win.__batfishHmrHandler({ routes: ['/about/'] });
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(warning).toHaveBeenCalled();
  });

  test('reloads when the hot runtime is not idle', async () => {
    const { win, reload } = createWindow('/about/');
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const hot = {
      status: vi.fn(() => 'apply'),
      check: vi.fn(() => Promise.resolve([]))
    };
    setupBatfishHmr({ hot, refresh: vi.fn() });
    win.__batfishHmrHandler({ routes: ['/about/'] });
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(hot.check).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalled();
  });

  test('applies chained hot updates until the runtime reaches the notified hash', async () => {
    const { win, reload } = createWindow('/about/');
    vi.stubGlobal('__webpack_hash__', 'hash-1');
    const check = vi.fn(() => {
      const current = (globalThis as any).__webpack_hash__;
      if (current === 'hash-1') {
        vi.stubGlobal('__webpack_hash__', 'hash-2');
        return Promise.resolve([['module-a']]);
      }
      if (current === 'hash-2') {
        vi.stubGlobal('__webpack_hash__', 'hash-3');
        return Promise.resolve([['module-b']]);
      }
      return Promise.resolve([]);
    });
    const refresh = vi.fn(() => Promise.resolve());
    setupBatfishHmr({ hot: { status: () => 'idle', check }, refresh });
    win.__batfishHmrHandler({ hash: 'hash-3' });
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(check).toHaveBeenCalledTimes(2);
    expect(reload).not.toHaveBeenCalled();
  });

  test('reloads affected routes when a hot update cannot reach the notified hash', async () => {
    const { win, reload } = createWindow('/about/');
    vi.stubGlobal('__webpack_hash__', 'hash-1');
    const check = vi.fn(() => Promise.resolve([['module-a']]));
    const refresh = vi.fn();
    setupBatfishHmr({ hot: { status: () => 'idle', check }, refresh });
    win.__batfishHmrHandler({ hash: 'hash-2', routes: ['/about/'] });
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(check).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();
  });

  test('reloads a page whose runtime missed a newer build hash', () => {
    const { win, reload } = createWindow('/about/');
    vi.stubGlobal('__webpack_hash__', 'hash-a');
    win.__batfishServerHash = 'hash-b';
    setupBatfishHmr({
      hot: { status: () => 'idle', check: vi.fn(() => null) },
      refresh: vi.fn()
    });
    expect(reload).toHaveBeenCalledTimes(1);

    const matching = createWindow('/about/');
    vi.stubGlobal('__webpack_hash__', 'hash-b');
    matching.win.__batfishServerHash = 'hash-b';
    setupBatfishHmr({
      hot: { status: () => 'idle', check: vi.fn(() => null) },
      refresh: vi.fn()
    });
    expect(matching.reload).not.toHaveBeenCalled();
    expect(typeof win.__batfishServerHashHandler).toBe('function');
  });

  test('reloads when a server hash arrives after the runtime initialized', () => {
    const { win, reload } = createWindow('/about/');
    vi.stubGlobal('__webpack_hash__', 'hash-a');
    setupBatfishHmr({
      hot: { status: () => 'idle', check: vi.fn(() => null) },
      refresh: vi.fn()
    });
    win.__batfishServerHashHandler('hash-a');
    expect(reload).not.toHaveBeenCalled();
    win.__batfishServerHashHandler('hash-b');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test('does nothing without an HMR runtime', () => {
    const { win } = createWindow();
    setupBatfishHmr({ hot: undefined, refresh: vi.fn() });
    expect(win.__batfishHmrHandler).toBeUndefined();
  });
});
