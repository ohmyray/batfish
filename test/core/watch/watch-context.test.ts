import type {
  BatfishConfig,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

import chokidar from 'chokidar';
import path from 'path';
import writeContextModule from '../../../packages/core/src/build/pages/write-context-module';
import watchContext from '../../../packages/core/src/watch/watch-context';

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

vi.mock('../../../packages/core/src/build/pages/write-context-module', () => {
  return { default: vi.fn(() => Promise.resolve('mock/context.js')) };
});

const mockedChokidar = chokidar as unknown as {
  watch: ReturnType<typeof vi.fn>;
  watcher: { on: ReturnType<typeof vi.fn> };
};
const mockedWriteContextModule = writeContextModule as unknown as ReturnType<
  typeof vi.fn
>;

describe('watchContext', () => {
  let onError: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    onError = vi.fn();
  });

  test('creates a watcher', () => {
    watchContext(
      { pagesDirectory: 'src/pages/' } as BatfishConfig,
      { onError } as unknown as BatfishWatcherOptions
    );
    expect(mockedChokidar.watch).toHaveBeenCalledWith(
      '**/*.{js,jsx,ts,tsx,md}',
      {
        ignoreInitial: true,
        cwd: 'src/pages/',
        awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 }
      }
    );
  });

  test('handles errors', () => {
    watchContext(
      { pagesDirectory: 'src/pages/' } as BatfishConfig,
      { onError } as unknown as BatfishWatcherOptions
    );
    expect(mockedChokidar.watcher.on).toHaveBeenCalledWith('error', onError);
  });

  test('rebuilds the context module on change events', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' } as BatfishConfig;
    watchContext(batfishConfig, {
      onError
    } as unknown as BatfishWatcherOptions);
    expect(mockedChokidar.watcher.on.mock.calls[0][0]).toBe('change');
    // Manually trigger a change event.
    mockedChokidar.watcher.on.mock.calls[0][1]();
    expect(writeContextModule).toHaveBeenCalledWith(
      batfishConfig,
      expect.objectContaining({
        pagesDataCache: expect.anything(),
        pageModuleCache: expect.anything()
      })
    );
  });

  test('rebuilds the context module on unlink events', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' } as BatfishConfig;
    watchContext(batfishConfig, {
      onError
    } as unknown as BatfishWatcherOptions);
    expect(mockedChokidar.watcher.on.mock.calls[1][0]).toBe('unlink');
    // Manually trigger a change event.
    mockedChokidar.watcher.on.mock.calls[1][1]();
    expect(writeContextModule).toHaveBeenCalledWith(
      batfishConfig,
      expect.objectContaining({
        pagesDataCache: expect.anything(),
        pageModuleCache: expect.anything()
      })
    );
  });

  test('rebuilds the context module on add events', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' } as BatfishConfig;
    watchContext(batfishConfig, {
      onError
    } as unknown as BatfishWatcherOptions);
    expect(mockedChokidar.watcher.on.mock.calls[2][0]).toBe('add');
    // Manually trigger a change event.
    mockedChokidar.watcher.on.mock.calls[2][1]();
    expect(writeContextModule).toHaveBeenCalledWith(
      batfishConfig,
      expect.objectContaining({
        pagesDataCache: expect.anything(),
        pageModuleCache: expect.anything()
      })
    );
  });

  test('passes changed page files for incremental context rebuilds', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' } as BatfishConfig;
    mockedWriteContextModule.mockClear();
    watchContext(batfishConfig, {
      onError
    } as unknown as BatfishWatcherOptions);
    const changeHandler = mockedChokidar.watcher.on.mock.calls[0][1];
    changeHandler('guide.md');
    expect(writeContextModule).toHaveBeenCalledWith(
      batfishConfig,
      expect.objectContaining({
        changedPageFiles: [path.resolve('src/pages/', 'guide.md')]
      })
    );
  });

  test('handles errors writing the context module', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' } as BatfishConfig;
    watchContext(batfishConfig, {
      onError
    } as unknown as BatfishWatcherOptions);
    expect(mockedChokidar.watcher.on.mock.calls[0][0]).toBe('change');
    // Set up the error.
    const error = new Error();
    mockedWriteContextModule.mockReturnValue(Promise.reject(error));
    // Manually trigger a change event.
    mockedChokidar.watcher.on.mock.calls[0][1]();
    expect(writeContextModule).toHaveBeenCalledWith(
      batfishConfig,
      expect.objectContaining({
        pagesDataCache: expect.anything(),
        pageModuleCache: expect.anything()
      })
    );
    return new Promise((resolve) => setTimeout(resolve, 100)).then(() => {
      expect(onError).toHaveBeenCalledWith(error);
    });
  });

  test('delegates to a provided content service without local caches', () => {
    const batfishConfig = { pagesDirectory: 'src/pages/' } as BatfishConfig;
    const content = {
      writeContextModule: vi.fn(() => Promise.resolve('mock/context.js'))
    };
    mockedWriteContextModule.mockClear();
    watchContext(
      batfishConfig,
      { onError } as unknown as BatfishWatcherOptions,
      content
    );
    const changeHandler = mockedChokidar.watcher.on.mock.calls[0][1];
    changeHandler('guide.md');
    expect(content.writeContextModule).toHaveBeenCalledWith(batfishConfig, {
      changedPageFiles: [path.resolve('src/pages/', 'guide.md')]
    });
    expect(mockedWriteContextModule).not.toHaveBeenCalled();
  });
});
