// @ts-nocheck
'use strict';

import start from '../src/node/start';
import compileStylesheets from '../src/node/compile-stylesheets';
import watchCss from '../src/node/watch-css';
import watchWebpack from '../src/node/watch-webpack';
import maybeClearOutputDirectory from '../src/node/maybe-clear-output-directory';
import constants from '../src/node/constants';
import validateConfig from '../src/node/validate-config';
import devServer from '../src/node/dev-server';
import nonPageFiles from '../src/node/non-page-files';

vi.mock('../src/node/get-port', () => ({
  default: {
    getPort: vi.fn(() => Promise.resolve('mock-port')),
    portInUsageMessages: vi.fn(() => Promise.resolve('mock-port'))
  }
}));

vi.mock('../src/node/create-webpack-config-client', () => {
  return { default: vi.fn(() => Promise.resolve({ mockConfigClient: true })) };
});

vi.mock('../src/node/compile-stylesheets', () => {
  return { default: vi.fn(() => Promise.resolve('mock-stylesheet.css')) };
});

vi.mock('../src/node/watch-css', () => ({ default: vi.fn() }));

vi.mock('../src/node/watch-webpack', () => ({ default: vi.fn() }));

vi.mock('../src/node/dev-server', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../src/node/non-page-files', () => {
  return {
    default: {
      watch: vi.fn(),
      copy: vi.fn(() => Promise.resolve())
    }
  };
});

vi.mock('../src/node/maybe-clear-output-directory', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../src/node/validate-config', () => {
  const fn = vi.fn(() => fn.mockValidatedConfig);
  fn.mockValidatedConfig = {};
  return { default: fn };
});

describe('start', () => {
  beforeEach(() => {
    validateConfig.mockValidatedConfig = {
      port: 6666,
      publicAssetsPath: 'assets',
      outputDirectory: '/mock/output',
      pagesDirectory: '/mock/pages'
    };
  });

  test('validates the config', () => {
    const rawConfig = {
      foo: 'bar'
    };
    const emitter = start(rawConfig, 'project-directory');
    emitter.on(constants.EVENT_ERROR, logEmitterError);
    expect(validateConfig).toHaveBeenCalledWith(
      { foo: 'bar' },
      'project-directory'
    );
  });

  test('catches errors while validating config', () =>
    new Promise((done) => {
      const expectedError = new Error();
      validateConfig.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = start({ badProperty: true });
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('creates a server', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.siteBasePath = '/walk/';
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(devServer).toHaveBeenCalledTimes(1);
        expect(devServer).toHaveBeenCalledWith(
          validateConfig.mockValidatedConfig,
          'mock-port'
        );
        done();
      });
    }));

  test('handles errors when creating a server', () =>
    new Promise((done) => {
      const expectedError = new Error();
      devServer.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('maybe clears the output directory', () =>
    flush().then(() => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      return flush().then(() => {
        expect(maybeClearOutputDirectory).toHaveBeenCalledTimes(1);
        expect(maybeClearOutputDirectory.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
      });
    }));

  test('compiles stylesheets', () =>
    new Promise((done) => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(compileStylesheets).toHaveBeenCalledTimes(1);
        expect(compileStylesheets.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
        done();
      });
    }));

  test('handles errors in stylesheet compilation', () =>
    new Promise((done) => {
      const expectedError = new Error();
      compileStylesheets.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('starts the css watcher', () =>
    new Promise((done) => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(watchCss).toHaveBeenCalledTimes(1);
        expect(watchCss.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
        expect(watchCss.mock.calls[0][1].onError).toBeInstanceOf(Function);
        expect(watchCss.mock.calls[0][1].onNotification).toBeInstanceOf(
          Function
        );
        done();
      });
    }));

  test('catches errors from the css watcher', () =>
    new Promise((done) => {
      const expectedError = new Error();
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
      });
      flush().then(() => {
        watchCss.mock.calls[0][1].onError(expectedError);
        done();
      });
    }));

  test('emits startup progress ending at 100 on first compile', () =>
    new Promise((done) => {
      const updates = [];
      watchWebpack.mockImplementationOnce((config, { onFirstCompile }) => {
        onFirstCompile();
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_PROGRESS, (update) => {
        updates.push(update);
        if (update.done) {
          try {
            expect(update).toEqual({
              percent: 100,
              label: 'Ready',
              done: true
            });
            for (let i = 1; i < updates.length; i += 1) {
              expect(updates[i].percent).toBeGreaterThanOrEqual(
                updates[i - 1].percent
              );
            }
            done();
          } catch (error) {
            done(error);
          }
        }
      });
    }));

  test('handles notifications from the css watcher', () =>
    new Promise((done) => {
      const expectedMessage = 'mock message';
      const emitter = start();
      emitter.on(constants.EVENT_NOTIFICATION, (message) => {
        if (message === expectedMessage) {
          done();
        }
      });
      flush().then(() => {
        watchCss.mock.calls[0][1].onNotification(expectedMessage);
      });
    }));

  test('starts the webpack watcher', () =>
    new Promise((done) => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(watchWebpack).toHaveBeenCalledTimes(1);
        expect(watchWebpack.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
        expect(watchWebpack.mock.calls[0][1].onError).toBeInstanceOf(Function);
        expect(watchWebpack.mock.calls[0][1].onNotification).toBeInstanceOf(
          Function
        );
        expect(watchWebpack.mock.calls[0][1].onFirstCompile).toBeInstanceOf(
          Function
        );
        done();
      });
    }));

  test('catches webpack watcher unexpected errors', () =>
    new Promise((done) => {
      const expectedError = new Error();
      watchWebpack.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('catches webpack watcher expected errors', () =>
    new Promise((done) => {
      const expectedError = new Error();
      watchWebpack.mockImplementationOnce((config, { onError }) => {
        onError(expectedError);
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('catches webpack watcher notifications', () =>
    new Promise((done) => {
      watchWebpack.mockImplementationOnce((config, { onNotification }) => {
        onNotification('mock-notification');
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_NOTIFICATION, (message) => {
        if (message === 'mock-notification') {
          done();
        }
      });
    }));

  test('starts the non-page-file watcher', () =>
    new Promise((done) => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(nonPageFiles.watch).toHaveBeenCalledTimes(1);
        expect(nonPageFiles.watch.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
        expect(nonPageFiles.watch.mock.calls[0][1].onError).toBeInstanceOf(
          Function
        );
        expect(
          nonPageFiles.watch.mock.calls[0][1].onNotification
        ).toBeInstanceOf(Function);
        done();
      });
    }));

  test('catches non-page-file watcher unexpected errors', () =>
    new Promise((done) => {
      const expectedError = new Error();
      nonPageFiles.watch.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('catches non-page-file watcher expected errors', () =>
    new Promise((done) => {
      const expectedError = new Error();
      nonPageFiles.watch.mockImplementationOnce((config, { onError }) => {
        onError(expectedError);
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('catches non-page-file watcher notifications', () =>
    new Promise((done) => {
      nonPageFiles.watch.mockImplementationOnce(
        (config, { onNotification }) => {
          onNotification('mock-notification');
        }
      );
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_NOTIFICATION, (message) => {
        if (message === 'mock-notification') {
          done();
        }
      });
    }));
});

function flush() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function logEmitterError(error) {
  console.error(error);
}
