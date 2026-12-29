'use strict';

import { rspack, HtmlRspackPlugin } from '@rspack/core';
import watchWebpack from '../packages/core/src/watch/watch-webpack';
import createWebpackConfigClient from '../packages/core/src/webpack/create-webpack-config-client';
import errorTypes from '../packages/core/src/shared/error-types';
import watchContext from '../packages/core/src/watch/watch-context';
import { asMock } from './test-util/mock';
const mockrspack = asMock(rspack);
const mockHtmlRspackPlugin = asMock(HtmlRspackPlugin);
const mockcreateWebpackConfigClient = asMock(createWebpackConfigClient);
const mockwatchContext = asMock(watchContext);

vi.mock('@rspack/core', () => {
  const compiler = {
    watch: vi.fn()
  };
  const mockRspack: any = vi.fn(() => compiler);
  mockRspack.compiler = compiler;
  return { rspack: mockRspack, HtmlRspackPlugin: vi.fn() };
});

vi.mock('../packages/core/src/webpack/create-webpack-config-client', () => {
  return { default: vi.fn(() => Promise.resolve({ mockClientClient: true })) };
});

vi.mock('../packages/core/src/watch/watch-context', () => {
  return { default: vi.fn() };
});

vi.mock('../packages/core/src/webpack/write-webpack-stats', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

function createMockStats(hash: any) {
  return {
    hash,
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
    batfishConfig = {
      outputDirectory: '/mock/output/directory/',
      pagesDirectory: '/mock/pages/directory/',
      temporaryDirectory: '/mock/temporary/directory/',
      stylesheets: ['one.css', 'two.css'],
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
          publicAssetsUrl: '/assets/'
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
        expect(mockrspack.compiler.watch.mock.calls[0][0]).toEqual({
          ignored: [/node_modules/]
        });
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
});
