import start from '../../../packages/core/src/commands/start';
import compileStylesheets from '../../../packages/core/src/build/css/compile-stylesheets';
import watchCss from '../../../packages/core/src/watch/watch-css';
import watchWebpack from '../../../packages/core/src/watch/watch-webpack';
import maybeClearOutputDirectory from '../../../packages/core/src/build/output/maybe-clear-output-directory';
import constants from '../../../packages/core/src/shared/constants';
import validateConfig from '../../../packages/core/src/config/validate-config';
import devServer from '../../../packages/core/src/server/dev-server';
import nonPageFiles from '../../../packages/core/src/build/output/non-page-files';
import { asMock } from '../../test-util/mock';
const mockcompileStylesheets = asMock(compileStylesheets);
const mockwatchCss = asMock(watchCss);
const mockwatchWebpack = asMock(watchWebpack);
const mockmaybeClearOutputDirectory = asMock(maybeClearOutputDirectory);
const mockvalidateConfig = asMock(validateConfig);
const mockdevServer = asMock(devServer);
const mocknonPageFiles = asMock(nonPageFiles);

vi.mock('../../../packages/core/src/server/get-port', () => ({
  default: {
    getPort: vi.fn(() => Promise.resolve('mock-port')),
    portInUsageMessages: vi.fn(() => Promise.resolve('mock-port'))
  }
}));

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-client',
  () => {
    return {
      default: vi.fn(() => Promise.resolve({ mockConfigClient: true }))
    };
  }
);

vi.mock('../../../packages/core/src/build/css/compile-stylesheets', () => {
  return { default: vi.fn(() => Promise.resolve('mock-stylesheet.css')) };
});

vi.mock('../../../packages/core/src/watch/watch-css', () => ({
  default: vi.fn()
}));

vi.mock('../../../packages/core/src/watch/watch-webpack', () => ({
  default: vi.fn()
}));

vi.mock('../../../packages/core/src/server/dev-server', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../../../packages/core/src/build/output/non-page-files', () => {
  return {
    default: {
      watch: vi.fn(),
      copy: vi.fn(() => Promise.resolve())
    }
  };
});

vi.mock(
  '../../../packages/core/src/build/output/maybe-clear-output-directory',
  () => {
    return { default: vi.fn(() => Promise.resolve()) };
  }
);

vi.mock('../../../packages/core/src/config/validate-config', () => {
  const fn: any = vi.fn(() => fn.mockValidatedConfig);
  fn.mockValidatedConfig = {};
  return { default: fn };
});

describe('start', () => {
  beforeEach(() => {
    mockvalidateConfig.mockValidatedConfig = {
      port: 6666,
      publicAssetsPath: 'assets',
      outputDirectory: '/mock/output',
      pagesDirectory: '/mock/pages'
    };
  });

  test('validates the config', () => {
    const rawConfig: any = {
      foo: 'bar'
    };
    const emitter = start(rawConfig, 'project-directory');
    emitter.on(constants.EVENT_ERROR, logEmitterError);
    expect(mockvalidateConfig).toHaveBeenCalledWith(
      { foo: 'bar' },
      'project-directory'
    );
  });

  test('catches errors while validating config', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockvalidateConfig.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = start({ badProperty: true } as any);
      emitter.on(constants.EVENT_ERROR, (error: any) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('creates a server', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.siteBasePath = '/walk/';
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockdevServer).toHaveBeenCalledTimes(1);
        expect(mockdevServer).toHaveBeenCalledWith(
          mockvalidateConfig.mockValidatedConfig,
          'mock-port'
        );
        done();
      });
    }));

  test('handles errors when creating a server', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockdevServer.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error: any) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('maybe clears the output directory', () =>
    flush().then(() => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      return flush().then(() => {
        expect(mockmaybeClearOutputDirectory).toHaveBeenCalledTimes(1);
        expect(mockmaybeClearOutputDirectory.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
      });
    }));

  test('compiles stylesheets', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockcompileStylesheets).toHaveBeenCalledTimes(1);
        expect(mockcompileStylesheets.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
        done();
      });
    }));

  test('handles errors in stylesheet compilation', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockcompileStylesheets.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error: any) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('starts the css watcher', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockwatchCss).toHaveBeenCalledTimes(1);
        expect(mockwatchCss.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
        expect(mockwatchCss.mock.calls[0][1].onError).toBeInstanceOf(Function);
        expect(mockwatchCss.mock.calls[0][1].onNotification).toBeInstanceOf(
          Function
        );
        done();
      });
    }));

  test('catches errors from the css watcher', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error: any) => {
        expect(error).toBe(expectedError);
      });
      flush().then(() => {
        mockwatchCss.mock.calls[0][1].onError(expectedError);
        done();
      });
    }));

  test('emits startup progress ending at 100 on first compile', () =>
    new Promise((done: (value?: unknown) => void) => {
      const updates: any[] = [];
      mockwatchWebpack.mockImplementationOnce(
        (config: any, { onFirstCompile }: any) => {
          onFirstCompile();
        }
      );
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
    new Promise((done: (value?: unknown) => void) => {
      const expectedMessage = 'mock message';
      const emitter = start();
      emitter.on(constants.EVENT_NOTIFICATION, (message) => {
        if (message === expectedMessage) {
          done();
        }
      });
      flush().then(() => {
        mockwatchCss.mock.calls[0][1].onNotification(expectedMessage);
      });
    }));

  test('starts the webpack watcher', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockwatchWebpack).toHaveBeenCalledTimes(1);
        expect(mockwatchWebpack.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
        expect(mockwatchWebpack.mock.calls[0][1].onError).toBeInstanceOf(
          Function
        );
        expect(mockwatchWebpack.mock.calls[0][1].onNotification).toBeInstanceOf(
          Function
        );
        expect(mockwatchWebpack.mock.calls[0][1].onFirstCompile).toBeInstanceOf(
          Function
        );
        done();
      });
    }));

  test('catches webpack watcher unexpected errors', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockwatchWebpack.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error: any) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('catches webpack watcher expected errors', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockwatchWebpack.mockImplementationOnce(
        (config: any, { onError }: any) => {
          onError(expectedError);
        }
      );
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error: any) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('catches webpack watcher notifications', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockwatchWebpack.mockImplementationOnce(
        (config: any, { onNotification }: any) => {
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

  test('starts the non-page-file watcher', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mocknonPageFiles.watch).toHaveBeenCalledTimes(1);
        expect(mocknonPageFiles.watch.mock.calls[0][0]).toHaveProperty(
          'outputDirectory',
          '/mock/output'
        );
        expect(mocknonPageFiles.watch.mock.calls[0][1].onError).toBeInstanceOf(
          Function
        );
        expect(
          mocknonPageFiles.watch.mock.calls[0][1].onNotification
        ).toBeInstanceOf(Function);
        done();
      });
    }));

  test('catches non-page-file watcher unexpected errors', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mocknonPageFiles.watch.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error: any) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('catches non-page-file watcher expected errors', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mocknonPageFiles.watch.mockImplementationOnce(
        (config: any, { onError }: any) => {
          onError(expectedError);
        }
      );
      const emitter = start();
      emitter.on(constants.EVENT_ERROR, (error: any) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('catches non-page-file watcher notifications', () =>
    new Promise((done: (value?: unknown) => void) => {
      mocknonPageFiles.watch.mockImplementationOnce(
        (config: any, { onNotification }: any) => {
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

function logEmitterError(error: any) {
  console.error(error);
}
