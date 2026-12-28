// @ts-nocheck
'use strict';

import { rspack, HtmlRspackPlugin } from '@rspack/core';
import watchWebpack from '../src/node/watch-webpack';
import createWebpackConfigClient from '../src/node/create-webpack-config-client';
import errorTypes from '../src/node/error-types';
import watchContext from '../src/node/watch-context';

vi.mock('@rspack/core', () => {
  const compiler = {
    watch: vi.fn()
  };
  const mockRspack = vi.fn(() => compiler);
  mockRspack.compiler = compiler;
  return { rspack: mockRspack, HtmlRspackPlugin: vi.fn() };
});

vi.mock('../src/node/create-webpack-config-client', () => {
  return { default: vi.fn(() => Promise.resolve({ mockClientClient: true })) };
});

vi.mock('../src/node/watch-context', () => {
  return { default: vi.fn() };
});

vi.mock('../src/node/write-webpack-stats', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

function createMockStats(hash) {
  return {
    hash,
    toJson: vi.fn(() => 'stats-to-json'),
    hasErrors: vi.fn(() => false)
  };
}

describe('watchWebpack', () => {
  let batfishConfig;
  let onError;
  let onNotification;
  let onFirstCompile;

  beforeEach(() => {
    onError = vi.fn();
    onNotification = vi.fn();
    onFirstCompile = vi.fn();
    HtmlRspackPlugin.mockClear();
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
    expect(createWebpackConfigClient).toHaveBeenCalledWith(batfishConfig, {
      devServer: true
    });
  });

  test('passes CSS basename through Rspack 2 template parameters', () =>
    new Promise((done) => {
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        expect(HtmlRspackPlugin).toHaveBeenCalledTimes(1);
        const options = HtmlRspackPlugin.mock.calls[0][0];
        const parameters = { htmlRspackPlugin: { tags: {} } };
        expect(options.templateParameters(parameters)).toEqual({
          ...parameters,
          cssBasename: 'batfish-styles.css'
        });
        done();
      });
    }));

  test('handles webpack configuration errors', () =>
    new Promise((done) => {
      const webpackError = new Error();
      rspack.mockImplementationOnce(() => {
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
    new Promise((done) => {
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        expect(rspack.compiler.watch).toHaveBeenCalledTimes(1);
        expect(rspack.compiler.watch.mock.calls[0][0]).toEqual({
          ignored: [/node_modules/]
        });
        expect(rspack.compiler.watch.mock.calls[0][1]).toBeInstanceOf(Function);
        done();
      });
    }));

  test('starts the context watcher', () =>
    new Promise((done) => {
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        expect(watchContext).toHaveBeenCalledTimes(1);
        expect(watchContext.mock.calls[0][0]).toBe(batfishConfig);
        expect(watchContext.mock.calls[0][1]).toHaveProperty('onError');
        done();
      });
    }));

  test('catches errors from context watcher', () =>
    new Promise((done) => {
      const expectedError = new Error();
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        watchContext.mock.calls[0][1].onError(expectedError);
        expect(onError).toHaveBeenLastCalledWith(expectedError);
        done();
      });
    }));

  test('on first compilation calls callbak', () =>
    new Promise((done) => {
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        // Invoke the watcher callback twice.
        rspack.compiler.watch.mock.calls[0][1](null, createMockStats('a'));
        expect(onFirstCompile).toHaveBeenCalledTimes(1);
        rspack.compiler.watch.mock.calls[0][1](null, createMockStats('b'));
        done();
      });
    }));

  test('handles fatal errors', () =>
    new Promise((done) => {
      const expectedError = new Error();
      watchWebpack(batfishConfig, { onError, onNotification, onFirstCompile });
      process.nextTick(() => {
        // Invoke the watcher callback with an error.
        rspack.compiler.watch.mock.calls[0][1](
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
