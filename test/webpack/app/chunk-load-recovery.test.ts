import {
  DEV_OVERLAY_EVENT,
  DEV_OVERLAY_WAIT_MS,
  isChunkLoadError,
  reloadForChunkLoadError,
  waitForDevOverlayRecovery
} from '../../../packages/webpack/src/app/routing/chunk-load-recovery';

function createOverlayWindow(initiallyVisible = false) {
  let overlayVisible = initiallyVisible;
  const listeners = new Map<string, Set<(event: any) => void>>();
  const win: any = {
    document: {
      documentElement: {
        classList: {
          contains: (name: string) =>
            name === 'batfish-dev-error' && overlayVisible
        }
      },
      getElementById: () => null
    },
    addEventListener: vi.fn((type: string, listener: (event: any) => void) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    }),
    removeEventListener: vi.fn(
      (type: string, listener: (event: any) => void) => {
        listeners.get(type)?.delete(listener);
      }
    ),
    setTimeout: vi.fn((handler: () => void, delay: number) =>
      setTimeout(handler, delay)
    ),
    clearTimeout: vi.fn((timer: any) => clearTimeout(timer)),
    dispatchOverlay(visible: boolean) {
      overlayVisible = visible;
      const event = { type: DEV_OVERLAY_EVENT, detail: { visible } };
      listeners.get(DEV_OVERLAY_EVENT)?.forEach((listener) => listener(event));
    },
    listenerCount() {
      return listeners.get(DEV_OVERLAY_EVENT)?.size || 0;
    }
  };
  return win;
}

describe('chunk load recovery', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('recognizes chunk load error messages across bundlers and browsers', () => {
    expect(
      isChunkLoadError(new Error('Loading chunk pages_about_js failed.'))
    ).toBe(true);
    expect(isChunkLoadError(new Error('Loading CSS chunk about failed.'))).toBe(
      true
    );
    expect(
      isChunkLoadError({
        name: 'ChunkLoadError',
        message: 'Something went wrong'
      })
    ).toBe(true);
    expect(
      isChunkLoadError(
        new TypeError('Failed to fetch dynamically imported module: /a.js')
      )
    ).toBe(true);
    expect(
      isChunkLoadError(
        new TypeError('error loading dynamically imported module')
      )
    ).toBe(true);
    expect(
      isChunkLoadError(new TypeError('Importing a module script failed.'))
    ).toBe(true);
    expect(
      isChunkLoadError(new Error('Unable to preload CSS for /a.css'))
    ).toBe(true);
    expect(isChunkLoadError(new Error('Unexpected token <'))).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });

  test('hard-navigates once per target and respects the cooldown', () => {
    const storageData = new Map<string, string>();
    const assign = vi.fn();
    const win = {
      location: { assign },
      sessionStorage: {
        getItem: (key: string) => storageData.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storageData.set(key, value);
        }
      }
    };
    const now = vi.spyOn(Date, 'now').mockReturnValue(100000);

    expect(reloadForChunkLoadError(win, '/about/?a=1#team')).toBe(true);
    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/about/?a=1#team');

    now.mockReturnValue(105000);
    expect(reloadForChunkLoadError(win, '/about/?a=1#team')).toBe(false);
    expect(assign).toHaveBeenCalledTimes(1);

    expect(reloadForChunkLoadError(win, '/other/')).toBe(true);
    expect(assign).toHaveBeenCalledTimes(2);

    now.mockReturnValue(111000);
    expect(reloadForChunkLoadError(win, '/about/?a=1#team')).toBe(true);
    expect(assign).toHaveBeenCalledTimes(3);
  });

  test('does not reload when navigation or storage is unavailable', () => {
    const assign = vi.fn();
    expect(reloadForChunkLoadError(undefined, '/about/')).toBe(false);
    expect(reloadForChunkLoadError({ location: {} }, '/about/')).toBe(false);
    expect(reloadForChunkLoadError({ location: { assign } }, '')).toBe(false);
    expect(reloadForChunkLoadError({ location: { assign } }, '/about/')).toBe(
      false
    );
    expect(
      reloadForChunkLoadError(
        {
          location: { assign },
          sessionStorage: {
            getItem: () => {
              throw new Error('denied');
            },
            setItem: () => {}
          }
        },
        '/about/'
      )
    ).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  test('waits for the overlay to appear and clear, then resolves', async () => {
    const win = createOverlayWindow(false);
    const recovery = waitForDevOverlayRecovery(win, new Error('chunk failed'));
    expect(win.listenerCount()).toBe(1);

    win.dispatchOverlay(true);
    expect(win.clearTimeout).toHaveBeenCalledTimes(1);
    win.dispatchOverlay(false);
    await expect(recovery.promise).resolves.toBeUndefined();
    expect(win.listenerCount()).toBe(0);
    expect(win.removeEventListener).toHaveBeenCalledWith(
      DEV_OVERLAY_EVENT,
      expect.any(Function)
    );
  });

  test('waits for a clear event when the overlay is already visible', async () => {
    const win = createOverlayWindow(true);
    const recovery = waitForDevOverlayRecovery(win, new Error('chunk failed'));
    expect(win.listenerCount()).toBe(1);
    expect(win.setTimeout).not.toHaveBeenCalled();
    win.dispatchOverlay(false);
    await expect(recovery.promise).resolves.toBeUndefined();
  });

  test('rejects with the original error when no overlay appears', async () => {
    vi.useFakeTimers();
    const win = createOverlayWindow(false);
    const error = new Error('Loading chunk about failed.');
    const recovery = waitForDevOverlayRecovery(win, error);
    const expectation = expect(recovery.promise).rejects.toBe(error);
    await vi.advanceTimersByTimeAsync(DEV_OVERLAY_WAIT_MS - 1);
    expect(win.listenerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    await expectation;
    expect(win.listenerCount()).toBe(0);
  });

  test('cancel rejects with the original error and removes the listener', async () => {
    const win = createOverlayWindow(false);
    const error = new Error('Loading chunk about failed.');
    const recovery = waitForDevOverlayRecovery(win, error);
    const expectation = expect(recovery.promise).rejects.toBe(error);
    recovery.cancel();
    await expectation;
    expect(win.listenerCount()).toBe(0);
  });
});
