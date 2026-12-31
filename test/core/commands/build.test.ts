import path from 'path';
import stripAnsi from 'strip-ansi';
import build from '../../../packages/core/src/commands/build';
import constants from '../../../packages/core/src/shared/constants';
import type { BatfishProgress } from '@israyyo/batfish-types';
import inlineCss from '../../../packages/core/src/build/css/inline-css';
import generateSitemap from '../../../packages/core/src/build/output/generate-sitemap';
import compileStylesheets from '../../../packages/core/src/build/css/compile-stylesheets';
import createWebpackConfigClient from '../../../packages/core/src/webpack/config/create-webpack-config-client';
import createWebpackConfigStatic from '../../../packages/core/src/webpack/config/create-webpack-config-static';
import maybeClearOutputDirectory from '../../../packages/core/src/build/output/maybe-clear-output-directory';
import nonPageFiles from '../../../packages/core/src/build/output/non-page-files';
import writeWebpackStats from '../../../packages/core/src/webpack/utils/write-webpack-stats';
import buildHtml from '../../../packages/core/src/build/html/build-html';
import webpackCompilePromise from '../../../packages/core/src/webpack/utils/webpack-compile-promise';
import validateConfig from '../../../packages/core/src/config/validate-config';
import { asMock } from '../../test-util/mock';
const mockinlineCss = asMock(inlineCss);
const mockgenerateSitemap = asMock(generateSitemap);
const mockcompileStylesheets = asMock(compileStylesheets);
const mockcreateWebpackConfigClient = asMock(createWebpackConfigClient);
const mockcreateWebpackConfigStatic = asMock(createWebpackConfigStatic);
const mockmaybeClearOutputDirectory = asMock(maybeClearOutputDirectory);
const mocknonPageFiles = asMock(nonPageFiles);
const mockwriteWebpackStats = asMock(writeWebpackStats);
const mockbuildHtml = asMock(buildHtml);
const mockwebpackCompilePromise = asMock(webpackCompilePromise);
const mockvalidateConfig = asMock(validateConfig);

vi.mock('../../../packages/core/src/build/css/inline-css', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../../../packages/core/src/build/output/generate-sitemap', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../../../packages/core/src/build/css/compile-stylesheets', () => {
  return { default: vi.fn(() => Promise.resolve('mock-stylesheet.css')) };
});

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-client',
  () => {
    return {
      default: vi.fn(() => Promise.resolve({ mockConfigClient: true }))
    };
  }
);

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-static',
  () => {
    return {
      default: vi.fn(() => Promise.resolve({ mockConfigStatic: true }))
    };
  }
);

vi.mock(
  '../../../packages/core/src/build/output/maybe-clear-output-directory',
  () => {
    return { default: vi.fn(() => Promise.resolve()) };
  }
);

vi.mock('../../../packages/core/src/build/output/non-page-files', () => {
  return {
    default: {
      copy: vi.fn(() => Promise.resolve())
    }
  };
});

vi.mock('../../../packages/core/src/webpack/utils/write-webpack-stats', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../../../packages/core/src/build/html/build-html', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock(
  '../../../packages/core/src/webpack/utils/webpack-compile-promise',
  () => {
    return {
      default: vi.fn(() =>
        Promise.resolve({
          startTime: 10,
          endTime: 15
        })
      )
    };
  }
);

vi.mock('../../../packages/core/src/config/validate-config', () => {
  const fn: any = vi.fn(() => fn.mockValidatedConfig);
  fn.mockValidatedConfig = {};
  return { default: fn };
});

vi.mock('../../../packages/core/src/shared/time/now', () => ({
  default: vi.fn(() => 10)
}));

describe('build', () => {
  beforeEach(() => {
    mockvalidateConfig.mockValidatedConfig = {
      outputDirectory: '/mock/output',
      publicAssetsPath: 'assets',
      production: true,
      siteOrigin: 'https://www.mapbox.com',
      verbose: false,
      staticHtmlInlineDeferCss: true,
      sitemap: true,
      webpack: { stats: true }
    };
  });

  test('validates the config after setting production: true', () => {
    const rawConfig: any = {
      foo: 'bar'
    };
    const emitter = build(rawConfig, 'project-directory');
    emitter.on(constants.EVENT_ERROR, logEmitterError);
    expect(mockvalidateConfig).toHaveBeenCalledWith(
      {
        foo: 'bar',
        production: true
      },
      'project-directory'
    );
  });

  test('does not set production: true if production is not undefined', () => {
    const rawConfig = {
      foo: 'bar',
      production: false
    };
    const emitter = build(rawConfig, 'project-directory');
    emitter.on(constants.EVENT_ERROR, logEmitterError);
    expect(mockvalidateConfig).toHaveBeenCalledWith(
      {
        foo: 'bar',
        production: false
      },
      'project-directory'
    );
  });

  test('creates client webpack config with custom publicAssetsPath', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig = {
        outputDirectory: '/mock/output',
        publicAssetsPath: 'site_assets'
      };
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        try {
          expect(mockcreateWebpackConfigClient).toHaveBeenCalledTimes(1);
          const call = mockcreateWebpackConfigClient.mock.calls[0];
          expect(call.length).toBe(3);
          expect(call[0]).toEqual({
            outputDirectory: path.join('/mock/output', 'site_assets'),
            publicAssetsPath: 'site_assets'
          });
          expect(call[1]).toBeUndefined();
          expect(call[2]).toBeTruthy();
          done();
        } catch (e) {
          done(e);
        }
      });
    }));

  test('creates static webpack config with custom publicAssetsPath', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig = {
        outputDirectory: '/mock/output',
        publicAssetsPath: 'site_assets'
      };
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockcreateWebpackConfigStatic).toHaveBeenCalledTimes(1);
        const call = mockcreateWebpackConfigStatic.mock.calls[0];
        expect(call.length).toBe(2);
        expect(call[0]).toEqual({
          outputDirectory: path.join('/mock/output', 'site_assets'),
          publicAssetsPath: 'site_assets'
        });
        expect(call[1]).toBeTruthy();
        done();
      });
    }));

  test('catches errors while validating config', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockvalidateConfig.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = build({ badProperty: true } as any);
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('maybe clears the output directory', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_DONE, () => {
        try {
          expect(mockmaybeClearOutputDirectory).toHaveBeenCalledWith(
            mockvalidateConfig.mockValidatedConfig
          );
          done();
        } catch (error) {
          done(error);
        }
      });
    }));

  test('compiles stylesheets if there are some', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = [
        'one.css',
        'two.css'
      ];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockcompileStylesheets).toHaveBeenCalledTimes(1);
        expect(mockcompileStylesheets).toHaveBeenCalledWith(
          mockvalidateConfig.mockValidatedConfig,
          path.join('/mock/output', 'assets')
        );
        done();
      });
    }));

  test('does not compile stylesheets if there are none', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = [];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockcompileStylesheets).not.toHaveBeenCalled();
        done();
      });
    }));

  test('catches errors when compiling stylesheets', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockcompileStylesheets.mockReturnValueOnce(Promise.reject(expectedError));
      mockvalidateConfig.mockValidatedConfig.stylesheets = [
        'one.css',
        'two.css'
      ];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('creates client webpack config', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockcreateWebpackConfigClient).toHaveBeenCalledTimes(1);
        const call = mockcreateWebpackConfigClient.mock.calls[0];
        expect(call.length).toBe(3);
        expect(call[0]).toEqual(
          Object.assign({}, mockvalidateConfig.mockValidatedConfig, {
            outputDirectory: path.join('/mock/output', 'assets'),
            production: true
          })
        );
        expect(call[2]).toBeTruthy();
        done();
      });
    }));

  test('catches errors when creating client webpack config', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockcreateWebpackConfigClient.mockReturnValueOnce(
        Promise.reject(expectedError)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('runs client webpack process', () =>
    new Promise((done: (value?: unknown) => void) => {
      const webpackConfig = {};
      mockcreateWebpackConfigClient.mockReturnValueOnce(
        Promise.resolve(webpackConfig)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockwebpackCompilePromise).toHaveBeenCalledWith(webpackConfig);
        done();
      });
    }));

  test('catches errors when running client webpack process', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockwebpackCompilePromise.mockReturnValueOnce(
        Promise.reject(expectedError)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('writes stats from client webpack process', () =>
    new Promise((done: (value?: unknown) => void) => {
      const stats = {};
      mockwebpackCompilePromise.mockReturnValueOnce(Promise.resolve(stats));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockwriteWebpackStats).toHaveBeenCalledWith(
          '/mock/output',
          stats
        );
        done();
      });
    }));

  test('catches errors when writing stats', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockwriteWebpackStats.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('creates static webpack config', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockcreateWebpackConfigStatic).toHaveBeenCalledTimes(1);
        const staticCall = mockcreateWebpackConfigStatic.mock.calls[0];
        expect(staticCall.length).toBe(2);
        expect(staticCall[0]).toEqual(
          Object.assign({}, mockvalidateConfig.mockValidatedConfig, {
            outputDirectory: path.join('/mock/output', 'assets'),
            production: true
          })
        );
        expect(staticCall[1]).toBeTruthy();
        done();
      });
    }));

  test('catches errors when creating static webpack config', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockcreateWebpackConfigStatic.mockReturnValueOnce(
        Promise.reject(expectedError)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('runs static webpack process', () =>
    new Promise((done: (value?: unknown) => void) => {
      const webpackConfig = {};
      mockcreateWebpackConfigStatic.mockReturnValueOnce(
        Promise.resolve(webpackConfig)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockwebpackCompilePromise).toHaveBeenCalledWith(webpackConfig);
        done();
      });
    }));

  test('catches errors when running static webpack process', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockwebpackCompilePromise.mockReturnValueOnce(
        Promise.reject(expectedError)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('copies non-page files', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mocknonPageFiles.copy).toHaveBeenCalledTimes(1);
        expect(mocknonPageFiles.copy).toHaveBeenCalledWith(
          mockvalidateConfig.mockValidatedConfig
        );
        done();
      });
    }));

  test('catches errors when copying non-page files', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mocknonPageFiles.copy.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('renders HTML', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockbuildHtml).toHaveBeenCalledTimes(1);
        expect(mockbuildHtml).toHaveBeenCalledWith(
          mockvalidateConfig.mockValidatedConfig,
          undefined
        );
        done();
      });
    }));

  test('renders HTML with CSS', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = [
        'one.css',
        'two.css'
      ];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockbuildHtml).toHaveBeenCalledTimes(1);
        expect(mockbuildHtml).toHaveBeenCalledWith(
          mockvalidateConfig.mockValidatedConfig,
          'mock-stylesheet.css'
        );
        done();
      });
    }));

  test('catches errors when rendering HTML', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockbuildHtml.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('if there are no stylesheets, skip CSS inlining', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockinlineCss).not.toHaveBeenCalled();
        done();
      });
    }));

  test('if staticHtmlInlineDeferCss is false, skip CSS inlining', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.staticHtmlInlineDeferCss = false;
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockinlineCss).not.toHaveBeenCalled();
        done();
      });
    }));

  test('if there are stylesheets but production option is not true, skip CSS inlining', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = [
        'one.css',
        'two.css'
      ];
      mockvalidateConfig.mockValidatedConfig.production = false;
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockinlineCss).not.toHaveBeenCalled();
        done();
      });
    }));

  test('if there are stylesheets and production is true, inline CSS', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = [
        'one.css',
        'two.css'
      ];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockinlineCss).toHaveBeenCalledTimes(1);
        expect(mockinlineCss.mock.calls[0][0]).toBe('/mock/output');
        expect(mockinlineCss.mock.calls[0][1]).toBe('mock-stylesheet.css');
        expect(mockinlineCss.mock.calls[0][2].verbose).toBe(false);
        expect(mockinlineCss.mock.calls[0][2].onNotification).toBeInstanceOf(
          Function
        );
        done();
      });
    }));

  test('catches errors while inlining CSS', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = [
        'one.css',
        'two.css'
      ];
      const expectedError = new Error();
      mockinlineCss.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('handles notifications while inlining CSS', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = [
        'one.css',
        'two.css'
      ];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        emitter.on(constants.EVENT_NOTIFICATION, (message) => {
          if (message === 'xyz') {
            done();
          }
        });
        mockinlineCss.mock.calls[0][2].onNotification('xyz');
      });
    }));

  test('if no CSS is inlined, build can complete', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = [];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_DONE, () => {
        done();
      });
    }));

  test('if config includes siteOrigin, creates a sitemap', () =>
    new Promise((done: (value?: unknown) => void) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockgenerateSitemap).toHaveBeenCalledWith(
          mockvalidateConfig.mockValidatedConfig
        );
        done();
      });
    }));

  test('handles errors creating a sitemap', () =>
    new Promise((done: (value?: unknown) => void) => {
      const expectedError = new Error();
      mockgenerateSitemap.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('if config does not include siteOrigin, does not create a sitemap', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.siteOrigin = undefined;
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockgenerateSitemap).not.toHaveBeenCalled();
        done();
      });
    }));

  test('if sitemap option is false, does not create a sitemap', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.sitemap = false;
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(mockgenerateSitemap).not.toHaveBeenCalled();
        done();
      });
    }));

  test('emits monotonic progress ending at 100 when done', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = ['one.css'];
      mockinlineCss.mockImplementationOnce(() => Promise.resolve());
      const updates: BatfishProgress[] = [];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_PROGRESS, (update: BatfishProgress) => {
        updates.push(update);
      });
      emitter.on(constants.EVENT_DONE, () => {
        try {
          expect(updates.length).toBeGreaterThan(5);
          expect(updates[0].percent).toBe(0);
          expect(updates[updates.length - 1]).toEqual({
            percent: 100,
            label: 'Build complete',
            done: true
          });
          for (let i = 1; i < updates.length; i += 1) {
            expect(updates[i].percent).toBeGreaterThanOrEqual(
              updates[i - 1].percent
            );
          }
          expect(
            updates.some((update) => update.label.includes('compiling CSS'))
          ).toBe(true);
          expect(
            updates.some((update) => update.label.includes('Inlining CSS'))
          ).toBe(true);
          expect(
            updates.some((update) => update.label.includes('Building sitemap'))
          ).toBe(true);
          done();
        } catch (error) {
          done(error);
        }
      });
    }));

  test('order of notifications, without CSS inlining or sitemap', () =>
    new Promise((done: (value?: unknown) => void) => {
      delete mockvalidateConfig.mockValidatedConfig.siteOrigin;
      const notifications: any[] = [];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_NOTIFICATION, (message) => {
        notifications.push(stripAnsi(message));
      });
      emitter.on(constants.EVENT_DONE, () => {
        expect(notifications).toMatchSnapshot();
        done();
      });
    }));

  test('order of notifications, *with* CSS inlining and sitemap', () =>
    new Promise((done: (value?: unknown) => void) => {
      mockvalidateConfig.mockValidatedConfig.stylesheets = [
        'one.css',
        'two.css'
      ];
      mockinlineCss.mockImplementationOnce(
        (a: any, b: any, { onNotification }: any) => {
          onNotification('CSS inlining message 1');
          onNotification('CSS inlining message 2');
          return Promise.resolve();
        }
      );
      const notifications: any[] = [];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_NOTIFICATION, (message) => {
        notifications.push(stripAnsi(message));
      });
      emitter.on(constants.EVENT_DONE, () => {
        expect(notifications).toMatchSnapshot();
        done();
      });
    }));
});

function flush() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function logEmitterError(error: any) {
  console.error(error.stack);
}
