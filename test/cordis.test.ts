// @ts-nocheck
'use strict';

import {
  createBatfishApp,
  createCommandEmitter,
  BatfishConfigService,
  BatfishReporter,
  BatfishWorkspace,
  BatfishWebpack,
  BatfishStylesheets,
  BatfishAssets,
  BatfishHtml,
  BatfishServer,
  BatfishWatcher,
  BatfishBabelrc
} from '../src/node/cordis';
import constants from '../src/node/constants';
import validateConfig from '../src/node/validate-config';

vi.mock('../src/node/inline-css', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock('../src/node/generate-sitemap', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock('../src/node/compile-stylesheets', () => ({
  default: vi.fn(() => Promise.resolve('mock-stylesheet.css'))
}));

vi.mock('../src/node/create-webpack-config-client', () => ({
  default: vi.fn(() => Promise.resolve({ mockConfigClient: true }))
}));

vi.mock('../src/node/create-webpack-config-static', () => ({
  default: vi.fn(() => Promise.resolve({ mockConfigStatic: true }))
}));

vi.mock('../src/node/maybe-clear-output-directory', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock('../src/node/non-page-files', () => ({
  default: {
    copy: vi.fn(() => Promise.resolve()),
    watch: vi.fn()
  }
}));

vi.mock('../src/node/write-webpack-stats', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock('../src/node/build-html', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock('../src/node/webpack-compile-promise', () => ({
  default: vi.fn(() =>
    Promise.resolve({
      startTime: 10,
      endTime: 15
    })
  )
}));

vi.mock('../src/node/validate-config', () => {
  const fn = vi.fn((rawConfig) =>
    Object.assign({}, fn.mockValidatedConfig, rawConfig)
  );
  fn.mockValidatedConfig = {};
  return { default: fn };
});

describe('Cordis runtime', () => {
  beforeEach(() => {
    validateConfig.mockValidatedConfig = {
      outputDirectory: '/mock/output',
      publicAssetsPath: 'assets',
      production: true,
      verbose: false,
      staticHtmlInlineDeferCss: false,
      stylesheets: [],
      sitemap: false,
      webpackStats: false
    };
  });

  test('registers every built-in capability as a Cordis service', async () => {
    const app = createBatfishApp({
      rawConfig: {},
      projectDirectory: '/mock/project'
    });
    await app.ready;

    expect(app.ctx.batfishConfig).toBeInstanceOf(BatfishConfigService);
    expect(app.ctx.batfishReporter).toBeInstanceOf(BatfishReporter);
    expect(app.ctx.batfishWorkspace).toBeInstanceOf(BatfishWorkspace);
    expect(app.ctx.batfishWebpack).toBeInstanceOf(BatfishWebpack);
    expect(app.ctx.batfishStylesheets).toBeInstanceOf(BatfishStylesheets);
    expect(app.ctx.batfishAssets).toBeInstanceOf(BatfishAssets);
    expect(app.ctx.batfishHtml).toBeInstanceOf(BatfishHtml);
    expect(app.ctx.batfishServer).toBeInstanceOf(BatfishServer);
    expect(app.ctx.batfishWatcher).toBeInstanceOf(BatfishWatcher);
    expect(app.ctx.batfishBabelrc).toBeInstanceOf(BatfishBabelrc);
    expect(app.ctx.batfishConfig.projectDirectory).toBe('/mock/project');
    expect(app.ctx.batfishConfig.assetsDirectory).toBe('/mock/output/assets');
    expect(app.ctx.batfishConfig.shouldInlineCss).toBe(false);

    await app.dispose();
    expect(app.ctx.get('batfishReporter')).toBeUndefined();
    expect(app.ctx.get('batfishWebpack')).toBeUndefined();
  });

  test('loads config and option plugins before running the command', async () => {
    const calls: any[] = [];
    const configPlugin = {
      name: 'test-config-plugin',
      apply(ctx, config) {
        calls.push(['config-plugin', config.value]);
      }
    };
    const hookPlugin = {
      name: 'test-hook-plugin',
      inject: ['batfishConfig', 'batfishReporter'],
      apply(ctx) {
        calls.push('apply');
        ctx.effect(() => () => calls.push('disposed'));
        ctx.on('batfish/build/before', (config) => {
          calls.push(['before', config.outputDirectory]);
        });
        ctx.on('batfish/build/after', () => {
          calls.push('after');
        });
      }
    };

    const app = createBatfishApp({
      command: 'build',
      projectDirectory: '/mock/project',
      rawConfig: {
        plugins: [{ plugin: configPlugin, config: { value: 7 } }]
      },
      plugins: [hookPlugin]
    });

    app.emitter.on(constants.EVENT_DONE, () => {
      calls.push('done');
    });
    const notifications: string[] = [];
    app.emitter.on(constants.EVENT_NOTIFICATION, (message) => {
      notifications.push(message);
    });

    await app.ready;

    expect(calls[0]).toEqual(['config-plugin', 7]);
    expect(calls[1]).toBe('apply');
    expect(calls).toContainEqual(['before', '/mock/output']);
    expect(calls.indexOf('after')).toBeGreaterThan(
      calls.indexOf(
        calls.find((entry) => Array.isArray(entry) && entry[0] === 'before')
      )
    );
    expect(calls.indexOf('after')).toBeLessThan(calls.indexOf('done'));
    expect(notifications).toContain('Starting build ...');
    expect(
      notifications.some((message) => message.includes('Finished build'))
    ).toBe(true);

    await app.dispose();
    expect(calls).toContain('disposed');
  });

  test('emits config validation errors asynchronously from the legacy adapter', async () => {
    const expectedError = new Error('bad config');
    validateConfig.mockImplementationOnce(() => {
      throw expectedError;
    });
    expect(() => createBatfishApp({ command: 'build', rawConfig: {} })).toThrow(
      expectedError
    );

    validateConfig.mockImplementationOnce(() => {
      throw expectedError;
    });
    const emitter = createCommandEmitter({ command: 'build', rawConfig: {} });
    const emittedError = await new Promise((resolve) => {
      emitter.once(constants.EVENT_ERROR, resolve);
    });
    expect(emittedError).toBe(expectedError);
  });

  test('reports plugin load failures through the error event', async () => {
    const expectedError = new Error('plugin boom');
    const failingPlugin = {
      name: 'failing-plugin',
      apply() {
        throw expectedError;
      }
    };
    const app = createBatfishApp({
      command: 'build',
      rawConfig: {},
      plugins: [failingPlugin]
    });
    const emittedError = new Promise((resolve) => {
      app.emitter.once(constants.EVENT_ERROR, resolve);
    });

    await expect(app.ready).rejects.toThrow('plugin boom');
    expect(await emittedError).toBe(expectedError);
  });
});
