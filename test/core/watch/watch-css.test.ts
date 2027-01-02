import type {
  BatfishConfig,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

import chokidar from 'chokidar';
import compileStylesheets from '../../../packages/core/src/build/css/compile-stylesheets';
import watchCss from '../../../packages/core/src/watch/watch-css';

vi.mock('chokidar', () => {
  const watcher = {
    on: vi.fn()
  };
  return {
    default: {
      watch: vi.fn(() => watcher),
      // Just for testing.
      watcher
    }
  };
});

vi.mock('../../../packages/core/src/build/css/compile-stylesheets', () => {
  return { default: vi.fn(() => Promise.resolve('mock/compiled.css')) };
});

const mockedChokidar = chokidar as unknown as {
  watch: ReturnType<typeof vi.fn>;
  watcher: { on: ReturnType<typeof vi.fn> };
};
const mockedCompileStylesheets = compileStylesheets as unknown as ReturnType<
  typeof vi.fn
>;

describe('watchCss', () => {
  let onError: ReturnType<typeof vi.fn>;
  let afterCompilation: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    onError = vi.fn();
    afterCompilation = vi.fn();
  });

  test('does nothing if there are no styles', () => {
    watchCss(
      { styles: [] } as unknown as BatfishConfig,
      { onError, afterCompilation } as unknown as BatfishWatcherOptions
    );
    expect(mockedChokidar.watch).not.toHaveBeenCalled();
  });

  test('creates a watcher', () => {
    watchCss(
      { styles: ['foo.css', 'bar.css'] } as unknown as BatfishConfig,
      { onError, afterCompilation } as unknown as BatfishWatcherOptions
    );
    expect(mockedChokidar.watch).toHaveBeenCalledWith(['foo.css', 'bar.css'], {
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 }
    });
  });

  test('handles errors', () => {
    watchCss(
      { styles: ['foo.css', 'bar.css'] } as unknown as BatfishConfig,
      { onError, afterCompilation } as unknown as BatfishWatcherOptions
    );
    expect(mockedChokidar.watcher.on).toHaveBeenCalledWith('error', onError);
  });

  test('handles change events', () => {
    const batfishConfig = {
      styles: ['foo.css', 'bar.css']
    } as unknown as BatfishConfig;
    watchCss(batfishConfig, {
      onError,
      afterCompilation
    } as unknown as BatfishWatcherOptions);
    expect(mockedChokidar.watcher.on.mock.calls[0][0]).toBe('change');
    // Manually trigger a change event.
    mockedChokidar.watcher.on.mock.calls[0][1]();
    expect(compileStylesheets).toHaveBeenCalledWith(
      batfishConfig,
      undefined,
      expect.any(Map)
    );
    return Promise.resolve(() => {
      expect(afterCompilation).toHaveBeenCalledWith('mock/compiled.css');
    });
  });

  test('handles CSS compilation errors', () => {
    const batfishConfig = {
      styles: ['foo.css', 'bar.css']
    } as unknown as BatfishConfig;
    watchCss(batfishConfig, {
      onError,
      afterCompilation
    } as unknown as BatfishWatcherOptions);
    expect(mockedChokidar.watcher.on.mock.calls[0][0]).toBe('change');
    // Set up the error
    const error = new Error();
    mockedCompileStylesheets.mockReturnValue(Promise.reject(error));
    // Manually trigger a change event.
    mockedChokidar.watcher.on.mock.calls[0][1]();
    return Promise.resolve(() => {
      expect(afterCompilation).not.toHaveBeenCalled();
      expect(onError).toHaveBeenCalledWith(error);
    });
  });

  test('reports stylesheet errors to the overlay handler and clears after recovery', async () => {
    const batfishConfig = {
      styles: ['foo.css']
    } as unknown as BatfishConfig;
    const compile = vi
      .fn()
      .mockRejectedValueOnce(
        new Error('PostCSS error: styles/foo.css:1:1: Unclosed block')
      )
      .mockResolvedValueOnce('injected.css');
    const onReload = vi.fn();
    const handleStyleErrors = vi.fn();
    watchCss(
      batfishConfig,
      { onError, onReload } as unknown as BatfishWatcherOptions,
      { compile, handleStyleErrors }
    );
    const changeHandler = mockedChokidar.watcher.on.mock.calls.find(
      (call: any[]) => call[0] === 'change'
    )![1];

    changeHandler();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(handleStyleErrors).toHaveBeenLastCalledWith([
      { message: 'styles/foo.css:1:1: Unclosed block' }
    ]);
    expect(onReload).not.toHaveBeenCalled();

    changeHandler();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(handleStyleErrors).toHaveBeenLastCalledWith([]);
    expect(handleStyleErrors).toHaveBeenCalledTimes(2);
    expect(onReload).toHaveBeenCalledWith({ type: 'css' });
  });

  test('falls back to overlay reload events without an HMR handler', async () => {
    const batfishConfig = {
      styles: ['foo.css']
    } as unknown as BatfishConfig;
    const compile = vi
      .fn()
      .mockRejectedValueOnce(new Error('PostCSS error: Unclosed block'))
      .mockResolvedValueOnce('injected.css');
    const onReload = vi.fn();
    watchCss(
      batfishConfig,
      { onError, onReload } as unknown as BatfishWatcherOptions,
      { compile }
    );
    const changeHandler = mockedChokidar.watcher.on.mock.calls.find(
      (call: any[]) => call[0] === 'change'
    )![1];

    changeHandler();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onReload).toHaveBeenCalledWith({
      type: 'overlay',
      errors: [{ message: 'Unclosed block' }]
    });

    changeHandler();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onReload).toHaveBeenCalledWith({ type: 'overlay', errors: [] });
    expect(onReload).toHaveBeenCalledWith({ type: 'css' });
  });

  test('uses an injected compile service when provided', async () => {
    const batfishConfig = {
      styles: ['foo.css']
    } as unknown as BatfishConfig;
    const compile = vi.fn(() => Promise.resolve('injected.css'));
    const onReload = vi.fn();
    watchCss(
      batfishConfig,
      { onError, onReload } as unknown as BatfishWatcherOptions,
      { compile }
    );
    const changeHandler = mockedChokidar.watcher.on.mock.calls.find(
      (call: any[]) => call[0] === 'change'
    )![1];
    changeHandler();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(compile).toHaveBeenCalledWith(
      batfishConfig,
      undefined,
      expect.any(Map)
    );
    expect(mockedCompileStylesheets).not.toHaveBeenCalled();
    expect(onReload).toHaveBeenCalledWith({ type: 'css' });
  });
});
