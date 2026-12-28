// @ts-nocheck
'use strict';

import chokidar from 'chokidar';
import compileStylesheets from '../src/node/compile-stylesheets';
import watchCss from '../src/node/watch-css';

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

vi.mock('../src/node/compile-stylesheets', () => {
  return { default: vi.fn(() => Promise.resolve('mock/compiled.css')) };
});

describe('watchCss', () => {
  let onError;
  let afterCompilation;

  beforeEach(() => {
    onError = vi.fn();
    afterCompilation = vi.fn();
  });

  test('does nothing if there are no stylesheets', () => {
    watchCss({ stylesheets: [] }, { onError, afterCompilation });
    expect(chokidar.watch).not.toHaveBeenCalled();
  });

  test('creates a watcher', () => {
    watchCss(
      { stylesheets: ['foo.css', 'bar.css'] },
      { onError, afterCompilation }
    );
    expect(chokidar.watch).toHaveBeenCalledWith(['foo.css', 'bar.css'], {
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 }
    });
  });

  test('handles errors', () => {
    watchCss(
      { stylesheets: ['foo.css', 'bar.css'] },
      { onError, afterCompilation }
    );
    expect(chokidar.watcher.on).toHaveBeenCalledWith('error', onError);
  });

  test('handles change events', () => {
    const batfishConfig = { stylesheets: ['foo.css', 'bar.css'] };
    watchCss(batfishConfig, { onError, afterCompilation });
    expect(chokidar.watcher.on.mock.calls[0][0]).toBe('change');
    // Manually trigger a change event.
    chokidar.watcher.on.mock.calls[0][1]();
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
    const batfishConfig = { stylesheets: ['foo.css', 'bar.css'] };
    watchCss(batfishConfig, { onError, afterCompilation });
    expect(chokidar.watcher.on.mock.calls[0][0]).toBe('change');
    // Set up the error
    const error = new Error();
    compileStylesheets.mockReturnValue(Promise.reject(error));
    // Manually trigger a change event.
    chokidar.watcher.on.mock.calls[0][1]();
    return Promise.resolve(() => {
      expect(afterCompilation).not.toHaveBeenCalled();
      expect(onError).toHaveBeenCalledWith(error);
    });
  });
});
