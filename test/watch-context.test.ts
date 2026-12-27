// @ts-nocheck
'use strict';

import chokidar from 'chokidar';
import writeContextModule from '../src/node/write-context-module';
import watchContext from '../src/node/watch-context';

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

vi.mock('../src/node/write-context-module', () => {
  return { default: vi.fn(() => Promise.resolve('mock/context.js')) };
});

describe('watchContext', () => {
  let onError;

  beforeEach(() => {
    onError = vi.fn();
  });

  test('creates a watcher', () => {
    watchContext({ pagesDirectory: 'src/pages/' }, { onError });
    expect(chokidar.watch).toHaveBeenCalledWith('**/*.{js,md}', {
      ignoreInitial: true,
      cwd: 'src/pages/',
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 }
    });
  });

  test('handles errors', () => {
    watchContext({ pagesDirectory: 'src/pages/' }, { onError });
    expect(chokidar.watcher.on).toHaveBeenCalledWith('error', onError);
  });

  test('rebuilds the context module on change events', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' };
    watchContext(batfishConfig, { onError });
    expect(chokidar.watcher.on.mock.calls[0][0]).toBe('change');
    // Manually trigger a change event.
    chokidar.watcher.on.mock.calls[0][1]();
    expect(writeContextModule).toHaveBeenCalledWith(batfishConfig);
  });

  test('rebuilds the context module on unlink events', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' };
    watchContext(batfishConfig, { onError });
    expect(chokidar.watcher.on.mock.calls[1][0]).toBe('unlink');
    // Manually trigger a change event.
    chokidar.watcher.on.mock.calls[1][1]();
    expect(writeContextModule).toHaveBeenCalledWith(batfishConfig);
  });

  test('rebuilds the context module on add events', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' };
    watchContext(batfishConfig, { onError });
    expect(chokidar.watcher.on.mock.calls[2][0]).toBe('add');
    // Manually trigger a change event.
    chokidar.watcher.on.mock.calls[2][1]();
    expect(writeContextModule).toHaveBeenCalledWith(batfishConfig);
  });

  test('handles errors writing the context module', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' };
    watchContext(batfishConfig, { onError });
    expect(chokidar.watcher.on.mock.calls[0][0]).toBe('change');
    // Set up the error.
    const error = new Error();
    writeContextModule.mockReturnValue(Promise.reject(error));
    // Manually trigger a change event.
    chokidar.watcher.on.mock.calls[0][1]();
    expect(writeContextModule).toHaveBeenCalledWith(batfishConfig);
    return new Promise((resolve) => setTimeout(resolve, 100)).then(() => {
      expect(onError).toHaveBeenCalledWith(error);
    });
  });
});
