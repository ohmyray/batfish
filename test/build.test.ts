// @ts-nocheck
'use strict';

import path from 'path';
import stripAnsi from 'strip-ansi';
import build from '../src/node/build';
import constants from '../src/node/constants';
import inlineCss from '../src/node/inline-css';
import generateSitemap from '../src/node/generate-sitemap';
import compileStylesheets from '../src/node/compile-stylesheets';
import createWebpackConfigClient from '../src/node/create-webpack-config-client';
import createWebpackConfigStatic from '../src/node/create-webpack-config-static';
import maybeClearOutputDirectory from '../src/node/maybe-clear-output-directory';
import nonPageFiles from '../src/node/non-page-files';
import writeWebpackStats from '../src/node/write-webpack-stats';
import buildHtml from '../src/node/build-html';
import webpackCompilePromise from '../src/node/webpack-compile-promise';
import validateConfig from '../src/node/validate-config';

vi.mock('../src/node/inline-css', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../src/node/generate-sitemap', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../src/node/compile-stylesheets', () => {
  return { default: vi.fn(() => Promise.resolve('mock-stylesheet.css')) };
});

vi.mock('../src/node/create-webpack-config-client', () => {
  return { default: vi.fn(() => Promise.resolve({ mockConfigClient: true })) };
});

vi.mock('../src/node/create-webpack-config-static', () => {
  return { default: vi.fn(() => Promise.resolve({ mockConfigStatic: true })) };
});

vi.mock('../src/node/maybe-clear-output-directory', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../src/node/non-page-files', () => {
  return {
    default: {
      copy: vi.fn(() => Promise.resolve())
    }
  };
});

vi.mock('../src/node/write-webpack-stats', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../src/node/build-html', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../src/node/webpack-compile-promise', () => {
  return {
    default: vi.fn(() =>
      Promise.resolve({
        startTime: 10,
        endTime: 15
      })
    )
  };
});

vi.mock('../src/node/validate-config', () => {
  const fn = vi.fn(() => fn.mockValidatedConfig);
  fn.mockValidatedConfig = {};
  return { default: fn };
});

vi.mock('../src/node/now', () => ({ default: vi.fn(() => 10) }));

describe('build', () => {
  beforeEach(() => {
    validateConfig.mockValidatedConfig = {
      outputDirectory: '/mock/output',
      publicAssetsPath: 'assets',
      production: true,
      siteOrigin: 'https://www.mapbox.com',
      verbose: false,
      staticHtmlInlineDeferCss: true,
      sitemap: true,
      webpackStats: true
    };
  });

  test('validates the config after setting production: true', () => {
    const rawConfig = {
      foo: 'bar'
    };
    const emitter = build(rawConfig, 'project-directory');
    emitter.on(constants.EVENT_ERROR, logEmitterError);
    expect(validateConfig).toHaveBeenCalledWith(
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
    expect(validateConfig).toHaveBeenCalledWith(
      {
        foo: 'bar',
        production: false
      },
      'project-directory'
    );
  });

  test('creates client webpack config with custom publicAssetsPath', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig = {
        outputDirectory: '/mock/output',
        publicAssetsPath: 'site_assets'
      };
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        try {
          expect(createWebpackConfigClient).toHaveBeenCalledTimes(1);
          expect(createWebpackConfigClient).toHaveBeenCalledWith({
            outputDirectory: path.join('/mock/output', 'site_assets'),
            publicAssetsPath: 'site_assets'
          });
          done();
        } catch (e) {
          done(e);
        }
      });
    }));

  test('creates static webpack config with custom publicAssetsPath', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig = {
        outputDirectory: '/mock/output',
        publicAssetsPath: 'site_assets'
      };
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(createWebpackConfigStatic).toHaveBeenCalledTimes(1);
        expect(createWebpackConfigStatic).toHaveBeenCalledWith({
          outputDirectory: path.join('/mock/output', 'site_assets'),
          publicAssetsPath: 'site_assets'
        });
        done();
      });
    }));

  test('catches errors while validating config', () =>
    new Promise((done) => {
      const expectedError = new Error();
      validateConfig.mockImplementationOnce(() => {
        throw expectedError;
      });
      const emitter = build({ badProperty: true });
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('maybe clears the output directory', () =>
    new Promise((done) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_DONE, () => {
        try {
          expect(maybeClearOutputDirectory).toHaveBeenCalledWith(
            validateConfig.mockValidatedConfig
          );
          done();
        } catch (error) {
          done(error);
        }
      });
    }));

  test('compiles stylesheets if there are some', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = ['one.css', 'two.css'];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(compileStylesheets).toHaveBeenCalledTimes(1);
        expect(compileStylesheets).toHaveBeenCalledWith(
          validateConfig.mockValidatedConfig,
          path.join('/mock/output', 'assets')
        );
        done();
      });
    }));

  test('does not compile stylesheets if there are none', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = [];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(compileStylesheets).not.toHaveBeenCalled();
        done();
      });
    }));

  test('catches errors when compiling stylesheets', () =>
    new Promise((done) => {
      const expectedError = new Error();
      compileStylesheets.mockReturnValueOnce(Promise.reject(expectedError));
      validateConfig.mockValidatedConfig.stylesheets = ['one.css', 'two.css'];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('creates client webpack config', () =>
    new Promise((done) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(createWebpackConfigClient).toHaveBeenCalledTimes(1);
        expect(createWebpackConfigClient).toHaveBeenCalledWith(
          Object.assign({}, validateConfig.mockValidatedConfig, {
            outputDirectory: path.join('/mock/output', 'assets'),
            production: true
          })
        );
        done();
      });
    }));

  test('catches errors when creating client webpack config', () =>
    new Promise((done) => {
      const expectedError = new Error();
      createWebpackConfigClient.mockReturnValueOnce(
        Promise.reject(expectedError)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('runs client webpack process', () =>
    new Promise((done) => {
      const webpackConfig = {};
      createWebpackConfigClient.mockReturnValueOnce(
        Promise.resolve(webpackConfig)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(webpackCompilePromise).toHaveBeenCalledWith(webpackConfig);
        done();
      });
    }));

  test('catches errors when running client webpack process', () =>
    new Promise((done) => {
      const expectedError = new Error();
      webpackCompilePromise.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('writes stats from client webpack process', () =>
    new Promise((done) => {
      const stats = {};
      webpackCompilePromise.mockReturnValueOnce(Promise.resolve(stats));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(writeWebpackStats).toHaveBeenCalledWith('/mock/output', stats);
        done();
      });
    }));

  test('catches errors when writing stats', () =>
    new Promise((done) => {
      const expectedError = new Error();
      writeWebpackStats.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('creates static webpack config', () =>
    new Promise((done) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(createWebpackConfigStatic).toHaveBeenCalledTimes(1);
        expect(createWebpackConfigStatic).toHaveBeenCalledWith(
          Object.assign({}, validateConfig.mockValidatedConfig, {
            outputDirectory: path.join('/mock/output', 'assets'),
            production: true
          })
        );
        done();
      });
    }));

  test('catches errors when creating static webpack config', () =>
    new Promise((done) => {
      const expectedError = new Error();
      createWebpackConfigStatic.mockReturnValueOnce(
        Promise.reject(expectedError)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('runs static webpack process', () =>
    new Promise((done) => {
      const webpackConfig = {};
      createWebpackConfigStatic.mockReturnValueOnce(
        Promise.resolve(webpackConfig)
      );
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(webpackCompilePromise).toHaveBeenCalledWith(webpackConfig);
        done();
      });
    }));

  test('catches errors when running static webpack process', () =>
    new Promise((done) => {
      const expectedError = new Error();
      webpackCompilePromise.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('copies non-page files', () =>
    new Promise((done) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(nonPageFiles.copy).toHaveBeenCalledTimes(1);
        expect(nonPageFiles.copy).toHaveBeenCalledWith(
          validateConfig.mockValidatedConfig
        );
        done();
      });
    }));

  test('catches errors when copying non-page files', () =>
    new Promise((done) => {
      const expectedError = new Error();
      nonPageFiles.copy.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('renders HTML', () =>
    new Promise((done) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(buildHtml).toHaveBeenCalledTimes(1);
        expect(buildHtml).toHaveBeenCalledWith(
          validateConfig.mockValidatedConfig,
          undefined
        );
        done();
      });
    }));

  test('renders HTML with CSS', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = ['one.css', 'two.css'];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(buildHtml).toHaveBeenCalledTimes(1);
        expect(buildHtml).toHaveBeenCalledWith(
          validateConfig.mockValidatedConfig,
          'mock-stylesheet.css'
        );
        done();
      });
    }));

  test('catches errors when rendering HTML', () =>
    new Promise((done) => {
      const expectedError = new Error();
      buildHtml.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('if there are no stylesheets, skip CSS inlining', () =>
    new Promise((done) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(inlineCss).not.toHaveBeenCalled();
        done();
      });
    }));

  test('if staticHtmlInlineDeferCss is false, skip CSS inlining', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.staticHtmlInlineDeferCss = false;
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(inlineCss).not.toHaveBeenCalled();
        done();
      });
    }));

  test('if there are stylesheets but production option is not true, skip CSS inlining', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = ['one.css', 'two.css'];
      validateConfig.mockValidatedConfig.production = false;
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(inlineCss).not.toHaveBeenCalled();
        done();
      });
    }));

  test('if there are stylesheets and production is true, inline CSS', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = ['one.css', 'two.css'];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(inlineCss).toHaveBeenCalledTimes(1);
        expect(inlineCss.mock.calls[0][0]).toBe('/mock/output');
        expect(inlineCss.mock.calls[0][1]).toBe('mock-stylesheet.css');
        expect(inlineCss.mock.calls[0][2].verbose).toBe(false);
        expect(inlineCss.mock.calls[0][2].onNotification).toBeInstanceOf(
          Function
        );
        done();
      });
    }));

  test('catches errors while inlining CSS', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = ['one.css', 'two.css'];
      const expectedError = new Error();
      inlineCss.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('handles notifications while inlining CSS', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = ['one.css', 'two.css'];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        emitter.on(constants.EVENT_NOTIFICATION, (message) => {
          if (message === 'xyz') {
            done();
          }
        });
        inlineCss.mock.calls[0][2].onNotification('xyz');
      });
    }));

  test('if no CSS is inlined, build can complete', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = [];
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      emitter.on(constants.EVENT_DONE, () => {
        done();
      });
    }));

  test('if config includes siteOrigin, creates a sitemap', () =>
    new Promise((done) => {
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(generateSitemap).toHaveBeenCalledWith(
          validateConfig.mockValidatedConfig
        );
        done();
      });
    }));

  test('handles errors creating a sitemap', () =>
    new Promise((done) => {
      const expectedError = new Error();
      generateSitemap.mockReturnValueOnce(Promise.reject(expectedError));
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, (error) => {
        expect(error).toBe(expectedError);
        done();
      });
    }));

  test('if config does not include siteOrigin, does not create a sitemap', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.siteOrigin = undefined;
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(generateSitemap).not.toHaveBeenCalled();
        done();
      });
    }));

  test('if sitemap option is false, does not create a sitemap', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.sitemap = false;
      const emitter = build();
      emitter.on(constants.EVENT_ERROR, logEmitterError);
      flush().then(() => {
        expect(generateSitemap).not.toHaveBeenCalled();
        done();
      });
    }));

  test('emits monotonic progress ending at 100 when done', () =>
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = ['one.css'];
      inlineCss.mockImplementationOnce(() => Promise.resolve());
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
    new Promise((done) => {
      delete validateConfig.mockValidatedConfig.siteOrigin;
      const notifications = [];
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
    new Promise((done) => {
      validateConfig.mockValidatedConfig.stylesheets = ['one.css', 'two.css'];
      inlineCss.mockImplementationOnce((a, b, { onNotification }) => {
        onNotification('CSS inlining message 1');
        onNotification('CSS inlining message 2');
        return Promise.resolve();
      });
      const notifications = [];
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

function logEmitterError(error) {
  console.error(error.stack);
}
