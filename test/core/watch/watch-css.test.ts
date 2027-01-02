import type {
  BatfishConfig,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import chokidar from 'chokidar';
import compileStylesheets from '../../../packages/core/src/build/css/compile-stylesheets';
import watchCss from '../../../packages/core/src/watch/watch-css';

vi.mock('chokidar', () => {
  const watcher = {
    on: vi.fn(),
    add: vi.fn(),
    unwatch: vi.fn(),
    close: vi.fn()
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
  watcher: {
    on: ReturnType<typeof vi.fn>;
    add: ReturnType<typeof vi.fn>;
    unwatch: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
  };
};
const mockedCompileStylesheets = compileStylesheets as unknown as ReturnType<
  typeof vi.fn
>;

const WAIT_WRITE_FINISH = {
  stabilityThreshold: 100,
  pollInterval: 20
};

function tick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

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

  test('watches @import dependencies and invalidates the cache when they change', async () => {
    const tempRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-watch-css-')
    );
    const entry = path.join(tempRoot, 'main.css');
    const imported = path.join(tempRoot, 'imported.css');
    fs.writeFileSync(entry, '@import "./imported.css";\n');
    fs.writeFileSync(imported, 'body { color: red; }\n');
    const cacheSizes: number[] = [];
    const compile = vi.fn(
      async (
        _config: BatfishConfig,
        _outDir?: string,
        cache?: Map<string, any>
      ) => {
        cacheSizes.push(cache!.size);
        cache!.set('marker', true);
        return 'injected.css';
      }
    );
    const onReload = vi.fn();
    const stop = watchCss(
      { styles: [entry] } as unknown as BatfishConfig,
      { onError, onReload } as unknown as BatfishWatcherOptions,
      { compile }
    );
    expect(mockedChokidar.watch).toHaveBeenCalledWith([entry, imported], {
      awaitWriteFinish: WAIT_WRITE_FINISH
    });
    const changeHandler = mockedChokidar.watcher.on.mock.calls.find(
      (call: any[]) => call[0] === 'change'
    )![1];
    try {
      changeHandler(entry);
      await tick();
      expect(cacheSizes).toEqual([0]);

      changeHandler(entry);
      await tick();
      expect(cacheSizes).toEqual([0, 1]);

      changeHandler(imported);
      await tick();
      expect(cacheSizes).toEqual([0, 1, 0]);
      expect(onReload).toHaveBeenCalledTimes(3);
      expect(onReload).toHaveBeenCalledWith({ type: 'css' });

      compile.mockClear();
      changeHandler(path.join(tempRoot, 'unrelated.js'));
      await tick();
      expect(compile).not.toHaveBeenCalled();
    } finally {
      stop?.();
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  test('watches the parent directory of a missing import and switches to the file when it appears', async () => {
    const tempRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-watch-css-')
    );
    const entry = path.join(tempRoot, 'main.css');
    const later = path.join(tempRoot, 'later.css');
    fs.writeFileSync(entry, '@import "./later.css";\n');
    const compile = vi.fn(() => Promise.resolve('injected.css'));
    const stop = watchCss(
      { styles: [entry] } as unknown as BatfishConfig,
      { onError } as unknown as BatfishWatcherOptions,
      { compile }
    );
    expect(mockedChokidar.watch).toHaveBeenCalledWith([entry, tempRoot], {
      awaitWriteFinish: WAIT_WRITE_FINISH
    });
    const changeHandler = mockedChokidar.watcher.on.mock.calls.find(
      (call: any[]) => call[0] === 'change'
    )![1];
    try {
      fs.writeFileSync(later, 'body { color: blue; }\n');
      changeHandler(later);
      await tick();
      expect(mockedChokidar.watcher.add).toHaveBeenCalledWith([later]);
      expect(mockedChokidar.watcher.unwatch).toHaveBeenCalledWith([tempRoot]);
      expect(compile).toHaveBeenCalledTimes(1);
    } finally {
      stop?.();
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  test('still handles CSS files matched by a glob stylesheet root', async () => {
    const compile = vi.fn(() => Promise.resolve('injected.css'));
    const stop = watchCss(
      { styles: ['styles/*.css'] } as unknown as BatfishConfig,
      { onError } as unknown as BatfishWatcherOptions,
      { compile }
    );
    const changeHandler = mockedChokidar.watcher.on.mock.calls.find(
      (call: any[]) => call[0] === 'change'
    )![1];
    try {
      changeHandler(path.join('styles', 'page.css'));
      await tick();
      expect(compile).toHaveBeenCalledTimes(1);
    } finally {
      stop?.();
    }
  });
});
