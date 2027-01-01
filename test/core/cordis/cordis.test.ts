import {
  createBatfishApp,
  createCommandEmitter,
  BatfishConfigService,
  BatfishFramework,
  BatfishBuildOrchestrator,
  BatfishPlugins,
  BatfishReporter,
  BatfishWorkspace,
  BatfishRspackBridge,
  BatfishWebpack,
  BatfishStylesheets,
  BatfishAssets,
  BatfishHtml,
  BatfishServer,
  BatfishWatcher,
  BatfishBabelrc
} from '../../../packages/core/src/cordis/index';
import path from 'path';
import constants from '../../../packages/core/src/shared/constants';
import validateConfig from '../../../packages/core/src/config/validate-config';
import { asMock } from '../../test-util/mock';
const mockvalidateConfig = asMock(validateConfig);

vi.mock('../../../packages/core/src/build/css/inline-css', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock('../../../packages/core/src/build/output/generate-sitemap', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock('../../../packages/core/src/build/css/compile-stylesheets', () => ({
  default: vi.fn(() => Promise.resolve('mock-stylesheet.css'))
}));

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-client',
  () => ({
    default: vi.fn(() => Promise.resolve({ mockConfigClient: true }))
  })
);

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-static',
  () => ({
    default: vi.fn(() => Promise.resolve({ mockConfigStatic: true }))
  })
);

vi.mock(
  '../../../packages/core/src/build/output/maybe-clear-output-directory',
  () => ({
    default: vi.fn(() => Promise.resolve())
  })
);

vi.mock('../../../packages/core/src/build/output/non-page-files', () => ({
  default: {
    copy: vi.fn(() => Promise.resolve()),
    watch: vi.fn()
  }
}));

vi.mock('../../../packages/core/src/webpack/utils/write-webpack-stats', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock('../../../packages/core/src/build/html/build-html', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock(
  '../../../packages/core/src/webpack/utils/webpack-compile-promise',
  () => ({
    default: vi.fn(() =>
      Promise.resolve({
        startTime: 10,
        endTime: 15
      })
    )
  })
);

vi.mock('../../../packages/core/src/config/validate-config', () => {
  const fn: any = vi.fn((rawConfig: any) =>
    Object.assign({}, fn.mockValidatedConfig, rawConfig)
  );
  fn.mockValidatedConfig = {};
  return { default: fn };
});

describe('Cordis runtime', () => {
  beforeEach(() => {
    mockvalidateConfig.mockValidatedConfig = {
      outDir: '/mock/output',
      assetsDir: 'assets',
      production: true,
      verbose: false,
      inlineCss: false,
      styles: [],
      sitemap: false,
      webpack: { stats: false }
    };
  });

  test('registers every built-in capability as a Cordis service', async () => {
    const app = createBatfishApp({
      rawConfig: {},
      projectDirectory: '/mock/project'
    });
    await app.ready;

    expect(app.ctx.batfishConfig).toBeInstanceOf(BatfishConfigService);
    expect(app.ctx.batfishFramework).toBeInstanceOf(BatfishFramework);
    expect(app.ctx.batfishBuildOrchestrator).toBeInstanceOf(
      BatfishBuildOrchestrator
    );
    expect(app.ctx.batfishPlugins).toBeInstanceOf(BatfishPlugins);
    expect(app.ctx.batfishReporter).toBeInstanceOf(BatfishReporter);
    expect(app.ctx.batfishWorkspace).toBeInstanceOf(BatfishWorkspace);
    expect(app.ctx.batfishRspack).toBeInstanceOf(BatfishRspackBridge);
    expect(app.ctx.batfishWebpack).toBeInstanceOf(BatfishWebpack);
    expect(app.ctx.batfishStylesheets).toBeInstanceOf(BatfishStylesheets);
    expect(app.ctx.batfishAssets).toBeInstanceOf(BatfishAssets);
    expect(app.ctx.batfishHtml).toBeInstanceOf(BatfishHtml);
    expect(app.ctx.batfishServer).toBeInstanceOf(BatfishServer);
    expect(app.ctx.batfishWatcher).toBeInstanceOf(BatfishWatcher);
    expect(app.ctx.batfishBabelrc).toBeInstanceOf(BatfishBabelrc);
    expect(app.ctx.batfishConfig.projectDirectory).toBe('/mock/project');
    expect(app.ctx.batfishConfig.assetsDirectory).toBe(
      path.join('/mock/output', 'assets')
    );
    expect(app.ctx.batfishConfig.shouldInlineCss).toBe(false);

    await app.dispose();
    expect(app.ctx.get('batfishReporter')).toBeUndefined();
    expect(app.ctx.get('batfishPlugins')).toBeUndefined();
    expect(app.ctx.get('batfishWebpack')).toBeUndefined();
    expect(app.ctx.get('batfishFramework')).toBeUndefined();
  });

  test('loads config and option plugins before running the command', async () => {
    const calls: any[] = [];
    const configPlugin = {
      name: 'test-config-plugin',
      apply(ctx: any, config: any) {
        calls.push(['config-plugin', config.value]);
      }
    };
    const hookPlugin = {
      name: 'test-hook-plugin',
      inject: ['batfishConfig', 'batfishReporter'],
      apply(ctx: any) {
        calls.push('apply');
        ctx.effect(() => () => calls.push('disposed'));
        ctx.on('batfish/build/before', (config: any) => {
          calls.push(['before', config.outDir]);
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

    expect(app.ctx.batfishConfig.command).toBe('build');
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

  test('tracks mounted plugins and supports update, restart, and dispose', async () => {
    const applied: any[] = [];
    const disposals: any[] = [];
    const configurablePlugin = {
      name: 'configurable-plugin',
      apply(ctx: any, config: any) {
        applied.push(config?.value);
        ctx.effect(() => () => disposals.push(config?.value));
      }
    };
    const latePlugin = {
      name: 'late-plugin',
      inject: ['batfishPlugins'],
      apply(ctx: any) {
        applied.push([
          'late',
          ctx.batfishPlugins
            .list()
            .some((plugin: any) => plugin.name === 'configurable-plugin')
        ]);
      }
    };
    const app = createBatfishApp({
      projectDirectory: '/mock/project',
      rawConfig: {},
      plugins: [
        { plugin: configurablePlugin, config: { value: 'one' } },
        latePlugin
      ]
    });
    const changes: any[] = [];
    app.ctx.on('batfish/plugins/change', (event) => {
      changes.push([event.action, event.plugin.name, event.plugin.state]);
    });

    await app.ready;

    expect(applied).toEqual(['one', ['late', true]]);
    const record = app.ctx.batfishPlugins
      .list()
      .find((plugin) => plugin.name === 'configurable-plugin');
    expect(record).toBeDefined();
    expect(record).toMatchObject({
      name: 'configurable-plugin',
      state: 'ACTIVE',
      config: { value: 'one' }
    });
    expect(app.ctx.batfishPlugins.get(record!.id)).toMatchObject({
      id: record!.id,
      name: 'configurable-plugin',
      state: 'ACTIVE'
    });
    expect(
      changes.some(
        ([action, name]) => action === 'added' && name === 'configurable-plugin'
      )
    ).toBe(true);
    expect(
      changes.some(
        ([action, name, state]) =>
          action === 'updated' &&
          name === 'configurable-plugin' &&
          state === 'ACTIVE'
      )
    ).toBe(true);

    await app.ctx.batfishPlugins.update(record!.id, { value: 'two' });
    expect(applied[applied.length - 1]).toBe('two');
    expect(disposals).toContain('one');
    expect(app.ctx.batfishPlugins.get(record!.id)?.config).toEqual({
      value: 'two'
    });

    await app.ctx.batfishPlugins.restart(record!.id);
    expect(applied[applied.length - 1]).toBe('two');
    expect(
      disposals.filter((value) => value === 'two').length
    ).toBeGreaterThanOrEqual(1);

    await app.ctx.batfishPlugins.dispose(record!.id);
    expect(app.ctx.batfishPlugins.get(record!.id)).toBeUndefined();
    expect(
      app.ctx.batfishPlugins
        .list()
        .some((plugin) => plugin.name === 'configurable-plugin')
    ).toBe(false);
    expect(
      changes.some(
        ([action, name, state]) =>
          action === 'removed' &&
          name === 'configurable-plugin' &&
          state === 'DISPOSED'
      )
    ).toBe(true);

    await app.dispose();
  });

  test('emits config validation errors asynchronously from the legacy adapter', async () => {
    const expectedError = new Error('bad config');
    mockvalidateConfig.mockImplementationOnce(() => {
      throw expectedError;
    });
    expect(() => createBatfishApp({ command: 'build', rawConfig: {} })).toThrow(
      expectedError
    );

    mockvalidateConfig.mockImplementationOnce(() => {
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
