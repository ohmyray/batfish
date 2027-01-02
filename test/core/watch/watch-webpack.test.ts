import { rspack, HtmlRspackPlugin } from '@rspack/core';
import watchWebpack from '../../../packages/core/src/watch/watch-webpack';
import createWebpackConfigClient from '../../../packages/core/src/webpack/config/create-webpack-config-client';
import errorTypes from '../../../packages/core/src/shared/errors/error-types';
import watchContext from '../../../packages/core/src/watch/watch-context';
import { readRouteManifest } from '../../../packages/core/src/build/pages/route-manifest';
import { asMock } from '../../test-util/mock';
const mockrspack = asMock(rspack);
const mockHtmlRspackPlugin = asMock(HtmlRspackPlugin);
const mockcreateWebpackConfigClient = asMock(createWebpackConfigClient);
const mockwatchContext = asMock(watchContext);
const mockReadRouteManifest = asMock(readRouteManifest);

vi.mock('@rspack/core', () => {
  const compiler = {
    watch: vi.fn()
  };
  const mockRspack: any = vi.fn(() => compiler);
  mockRspack.compiler = compiler;
  return { rspack: mockRspack, HtmlRspackPlugin: vi.fn() };
});

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-client',
  () => {
    return {
      default: vi.fn(() => Promise.resolve({ mockClientClient: true }))
    };
  }
);

vi.mock('../../../packages/core/src/watch/watch-context', () => {
  return { default: vi.fn() };
});

vi.mock('../../../packages/core/src/build/pages/route-manifest', () => {
  return { readRouteManifest: vi.fn(() => Promise.resolve([])) };
});

vi.mock('../../../packages/core/src/webpack/utils/write-webpack-stats', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

function createMockStats(hash: any, chunks?: Record<string, string>) {
  return {
    hash,
    compilation: {
      chunks: chunks
        ? Object.entries(chunks).map(([name, chunkHash]) => ({
            name,
            hash: chunkHash
          }))
        : []
    },
    toJson: vi.fn(() => 'stats-to-json'),
    hasErrors: vi.fn(() => false)
  };
}

describe('watchWebpack', () => {
  let batfishConfig: any;
  let onError: any;
  let onNotification: any;
  let onFirstCompile: any;

  beforeEach(() => {
    onError = vi.fn();
    onNotification = vi.fn();
    onFirstCompile = vi.fn();
    mockHtmlRspackPlugin.mockClear();
    mockReadRouteManifest.mockReset();
    mockReadRouteManifest.mockResolvedValue([]);
    batfishConfig = {
      outDir: '/mock/output/directory/',
      srcDir: '/mock/pages/directory/',
      cacheDir: '/mock/temporary/directory/',
      styles: ['one.css', 'two.css'],
      verbose: false
    };
  });

  test('creates a webpack client config', () => {
    watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
    expect(mockcreateWebpackConfigClient).toHaveBeenCalledWith(batfishConfig, {
      devServer: true
    });
  });

  test('passes CSS basename through Rspack 2 template parameters', () =>
    new Promise((done: (value?: unknown) => void) => {
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        expect(mockHtmlRspackPlugin).toHaveBeenCalledTimes(1);
        const options = mockHtmlRspackPlugin.mock.calls[0][0];
        const parameters = { htmlRspackPlugin: { tags: {} } };
        expect(options.templateParameters(parameters)).toEqual({
          ...parameters,
          cssBasename: 'batfish-styles.css',
          publicAssetsUrl: '/assets/',
          basePath: '/'
        });
        done();
      });
    }));

  test('handles webpack configuration errors', () =>
    new Promise((done: (value?: unknown) => void) => {
      const webpackError = new Error();
      mockrspack.mockImplementationOnce(() => {
        throw webpackError;
      });
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        expect(onError).toHaveBeenCalled();
        const error = onError.mock.calls[0][0];
        expect(error).toBeInstanceOf(errorTypes.WebpackFatalError);
        expect(error.originalError).toBe(webpackError);
        done();
      });
    }));

  test("starts webpack's watch", () =>
    new Promise((done: (value?: unknown) => void) => {
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        expect(mockrspack.compiler.watch).toHaveBeenCalledTimes(1);
        const ignored = mockrspack.compiler.watch.mock.calls[0][0].ignored;
        expect(ignored).toEqual([/node_modules/]);
        expect(mockrspack.compiler.watch.mock.calls[0][1]).toBeInstanceOf(
          Function
        );
        done();
      });
    }));

  test('starts the context watcher', () =>
    new Promise((done: (value?: unknown) => void) => {
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        expect(mockwatchContext).toHaveBeenCalledTimes(1);
        expect(mockwatchContext.mock.calls[0][0]).toBe(batfishConfig);
        expect(mockwatchContext.mock.calls[0][1]).toHaveProperty('onError');
        done();
      });
    }));

  test('catches errors from context watcher', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        mockwatchContext.mock.calls[0][1].onError(expectedError);
        expect(onError).toHaveBeenLastCalledWith(expectedError);
        done();
      });
    }));

  test('on first compilation calls callbak', () =>
    new Promise((done: (value?: unknown) => void) => {
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        // Invoke the watcher callback twice.
        mockrspack.compiler.watch.mock.calls[0][1](null, createMockStats('a'));
        expect(onFirstCompile).toHaveBeenCalledTimes(1);
        mockrspack.compiler.watch.mock.calls[0][1](null, createMockStats('b'));
        done();
      });
    }));

  test('reloads only changed routes and falls back for shared chunks', () =>
    new Promise((done: (value?: unknown) => void) => {
      const routes = [
        { path: '/e2e/', chunkName: 'e2e', is404: false },
        { path: '/e2e/about/', chunkName: 'e2e-about', is404: false }
      ];
      mockReadRouteManifest.mockResolvedValue(routes);
      const onReload = vi.fn();
      watchWebpack(batfishConfig, {
        onError,
        onNotification,
        onFirstCompile,
        onReload
      });
      process.nextTick(() => {
        const callback = mockrspack.compiler.watch.mock.calls[0][1];
        callback(
          null,
          createMockStats('first', {
            app: 'app-1',
            manifest: 'manifest-1',
            e2e: 'page-1',
            'e2e-about': 'about-1'
          })
        );
        callback(
          null,
          createMockStats('second', {
            app: 'app-1',
            manifest: 'manifest-2',
            e2e: 'page-2',
            'e2e-about': 'about-1'
          })
        );
        const waitForReload = (expectedCalls: number): Promise<void> => {
          if (onReload.mock.calls.length >= expectedCalls) {
            return Promise.resolve();
          }
          return new Promise<void>((resolve) => setTimeout(resolve, 5)).then(
            () => waitForReload(expectedCalls)
          );
        };
        waitForReload(1)
          .then(() => {
            expect(onReload).toHaveBeenCalledTimes(1);
            expect(onReload).toHaveBeenLastCalledWith({
              type: 'reload',
              routes: ['/e2e/']
            });
            callback(
              null,
              createMockStats('third', {
                app: 'app-2',
                manifest: 'manifest-3',
                e2e: 'page-2',
                'e2e-about': 'about-1'
              })
            );
            return waitForReload(2);
          })
          .then(() => {
            expect(onReload).toHaveBeenCalledTimes(2);
            expect(onReload).toHaveBeenLastCalledWith({ type: 'reload' });
            done();
          });
      });
    }));

  test('handles fatal errors', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        // Invoke the watcher callback with an error.
        mockrspack.compiler.watch.mock.calls[0][1](
          expectedError,
          createMockStats('a')
        );
        expect(onError).toHaveBeenCalled();
        const error = onError.mock.calls[0][0];
        expect(error).toBeInstanceOf(errorTypes.WebpackCompilationError);
        expect(error.originalError).toBe(expectedError);
        done();
      });
    }));

  test('uses injected runtime services and the HMR bridge when provided', async () => {
    const stopWatching = vi.fn();
    const stopContext = vi.fn();
    const dependencies: any = {
      createClientConfig: vi.fn(() =>
        Promise.resolve({ injectedClientConfig: true })
      ),
      htmlPlugin: vi.fn(() => 'injected-html-plugin'),
      watch: vi.fn(() => ({ close: stopWatching })),
      watchContext: vi.fn(() => Promise.resolve(stopContext)),
      handleCompilation: vi.fn(() => Promise.resolve())
    };
    mockcreateWebpackConfigClient.mockClear();
    mockrspack.compiler.watch.mockClear();
    mockHtmlRspackPlugin.mockClear();
    mockwatchContext.mockClear();
    const onReload = vi.fn();
    const stop = watchWebpack(
      batfishConfig,
      { onError, onNotification, onFirstCompile, onReload },
      dependencies
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(dependencies.createClientConfig).toHaveBeenCalledWith(
      batfishConfig,
      { devServer: true }
    );
    expect(mockcreateWebpackConfigClient).not.toHaveBeenCalled();
    expect(dependencies.htmlPlugin).toHaveBeenCalledTimes(1);
    expect(mockHtmlRspackPlugin).not.toHaveBeenCalled();
    expect(dependencies.watch).toHaveBeenCalledTimes(1);
    expect(mockrspack.compiler.watch).not.toHaveBeenCalled();
    expect(dependencies.watchContext).toHaveBeenCalledWith(batfishConfig, {
      onError: expect.any(Function)
    });

    const handler = dependencies.watch.mock.calls[0][2];
    const firstStats = createMockStats('first');
    handler(null, firstStats);
    expect(dependencies.handleCompilation).toHaveBeenLastCalledWith(
      batfishConfig,
      firstStats,
      false
    );
    const secondStats = createMockStats('second');
    handler(null, secondStats);
    expect(dependencies.handleCompilation).toHaveBeenLastCalledWith(
      batfishConfig,
      secondStats,
      true
    );
    expect(onReload).not.toHaveBeenCalled();

    stop();
    expect(stopWatching).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(stopContext).toHaveBeenCalledTimes(1);
  });

  test('reports compilation errors to the injected bridge', async () => {
    const stopWatching = vi.fn();
    const stopContext = vi.fn();
    const dependencies: any = {
      createClientConfig: vi.fn(() =>
        Promise.resolve({ injectedClientConfig: true })
      ),
      htmlPlugin: vi.fn(() => 'injected-html-plugin'),
      watch: vi.fn(() => ({ close: stopWatching })),
      watchContext: vi.fn(() => Promise.resolve(stopContext)),
      handleCompilation: vi.fn(() => Promise.resolve()),
      handleCompilationError: vi.fn(),
      onCompiler: vi.fn()
    };
    const stop = watchWebpack(
      batfishConfig,
      { onError, onNotification, onFirstCompile },
      dependencies
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    const handler = dependencies.watch.mock.calls[0][2];
    const errorStats = createMockStats('error-hash');
    errorStats.hasErrors.mockReturnValue(true);
    handler(null, errorStats);

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toBeInstanceOf(
      errorTypes.WebpackCompilationError
    );
    expect(dependencies.handleCompilationError).toHaveBeenCalledWith(
      batfishConfig,
      errorStats
    );
    expect(dependencies.handleCompilation).not.toHaveBeenCalled();

    stop();
    expect(stopWatching).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(stopContext).toHaveBeenCalledTimes(1);
  });

  test('binds the compiler to the injected bridge when provided', async () => {
    const stopWatching = vi.fn();
    const stopContext = vi.fn();
    const compiler = { options: { lazyCompilation: true } };
    const watching = { compiler, close: stopWatching };
    const dependencies: any = {
      createClientConfig: vi.fn(() =>
        Promise.resolve({ injectedClientConfig: true })
      ),
      htmlPlugin: vi.fn(() => 'injected-html-plugin'),
      watch: vi.fn(() => watching),
      watchContext: vi.fn(() => Promise.resolve(stopContext)),
      handleCompilation: vi.fn(() => Promise.resolve()),
      onCompiler: vi.fn()
    };
    const stop = watchWebpack(
      batfishConfig,
      { onError, onNotification, onFirstCompile },
      dependencies
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(dependencies.onCompiler).toHaveBeenCalledWith(compiler);
    stop();
    expect(stopWatching).toHaveBeenCalledTimes(1);
  });
});
