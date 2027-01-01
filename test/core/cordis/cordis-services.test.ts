import {
  createBatfishApp,
  createCommandEmitter,
  BatfishWatcher,
  BatfishServer,
  BatfishBabelrc,
  BatfishWebpack
} from '../../../packages/core/src/cordis/index';
import constants from '../../../packages/core/src/shared/constants';
import validateConfig from '../../../packages/core/src/config/validate-config';
import watchWebpack from '../../../packages/core/src/watch/watch-webpack';
import devServer from '../../../packages/core/src/server/dev-server';
import compileStylesheets from '../../../packages/core/src/build/css/compile-stylesheets';
import createWebpackConfigClient from '../../../packages/core/src/webpack/config/create-webpack-config-client';
import createWebpackConfigStatic from '../../../packages/core/src/webpack/config/create-webpack-config-static';
import buildHtml from '../../../packages/core/src/build/html/build-html';
import { asMock } from '../../test-util/mock';

const mockvalidateConfig = asMock(validateConfig);
const mockWatchWebpack = asMock(watchWebpack);
const mockDevServer = asMock(devServer);
const mockCompileStylesheets = asMock(compileStylesheets);
const mockCreateWebpackConfigClient = asMock(createWebpackConfigClient);
const mockCreateWebpackConfigStatic = asMock(createWebpackConfigStatic);
const mockBuildHtml = asMock(buildHtml);

const stops = {
  webpack: vi.fn(),
  css: vi.fn(),
  assets: vi.fn(),
  devServer: vi.fn()
};

vi.mock('../../../packages/core/src/config/validate-config', () => {
  const fn: any = vi.fn((rawConfig: any) =>
    Object.assign({}, fn.mockValidatedConfig, rawConfig)
  );
  fn.mockValidatedConfig = {};
  return { default: fn };
});

vi.mock('../../../packages/core/src/watch/watch-webpack', () => ({
  default: vi.fn(() => stops.webpack)
}));

vi.mock('../../../packages/core/src/watch/watch-css', () => ({
  default: vi.fn(() => stops.css)
}));

vi.mock('../../../packages/core/src/build/output/non-page-files', () => ({
  default: {
    watch: vi.fn(() => stops.assets),
    copy: vi.fn(() => Promise.resolve())
  }
}));

vi.mock('../../../packages/core/src/server/dev-server', () => ({
  default: vi.fn(() =>
    Promise.resolve({
      port: 4321,
      reload: vi.fn(),
      exit: stops.devServer
    })
  )
}));

vi.mock('../../../packages/core/src/build/css/compile-stylesheets', () => ({
  default: vi.fn(() => Promise.resolve('mock-stylesheet.css'))
}));

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-client',
  () => ({
    default: vi.fn(() => Promise.resolve({ target: 'client' }))
  })
);

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-static',
  () => ({
    default: vi.fn(() => Promise.resolve({ target: 'static' }))
  })
);

vi.mock('../../../packages/core/src/build/html/build-html', () => ({
  default: vi.fn(() => Promise.resolve())
}));

describe('Cordis service integration', () => {
  beforeEach(() => {
    mockvalidateConfig.mockValidatedConfig = {
      port: 8080,
      outDir: '/mock/output',
      assetsDir: 'assets',
      production: false,
      verbose: false,
      inlineCss: false,
      styles: [],
      sitemap: false,
      webpack: { stats: false }
    };
    Object.values(stops).forEach((stop) => stop.mockClear());
    mockWatchWebpack.mockClear();
    mockDevServer.mockClear();
    mockCompileStylesheets.mockClear();
    mockCreateWebpackConfigClient.mockClear();
    mockCreateWebpackConfigStatic.mockClear();
    mockBuildHtml.mockClear();
  });

  test('declares service-level inject metadata', () => {
    expect((BatfishWatcher as any).inject).toEqual([
      'batfishReporter',
      'batfishWebpack',
      'batfishRspack',
      'batfishContent'
    ]);
    expect((BatfishServer as any).inject).toEqual([
      'batfishReporter',
      'batfishContent'
    ]);
    expect((BatfishBabelrc as any).inject).toEqual([
      'batfishConfig',
      'batfishFramework'
    ]);
    expect((BatfishWebpack as any).inject).toContain('batfishFramework');
  });

  test('bridges watcher callbacks through Cordis events and cleans up from the service', async () => {
    const app = createBatfishApp({
      projectDirectory: '/mock/project',
      rawConfig: {}
    });
    await app.ready;
    const notifications: string[] = [];
    const legacyNotifications: string[] = [];
    const errors: unknown[] = [];
    const legacyErrors: unknown[] = [];
    const reloadEvents: string[] = [];
    let firstCompileCount = 0;
    app.ctx.on('batfish/notification', (message) => {
      notifications.push(message);
    });
    app.ctx.on('batfish/error', (error) => {
      errors.push(error);
    });
    app.ctx.on('batfish/reload', (event) => {
      reloadEvents.push(event.type);
    });
    app.ctx.on('batfish/watch/first-compile', () => {
      firstCompileCount += 1;
    });
    app.emitter.on(constants.EVENT_NOTIFICATION, (message) => {
      legacyNotifications.push(message);
    });
    app.emitter.on(constants.EVENT_ERROR, (error) => {
      legacyErrors.push(error);
    });

    await app.ctx.batfishWatcher.watchWebpack(app.ctx.batfishConfig.config);
    expect(mockWatchWebpack).toHaveBeenCalledTimes(1);
    const options = mockWatchWebpack.mock.calls[0][1];
    const expectedError = new Error('watcher failure');
    options.onNotification('watcher message');
    options.onError(expectedError);
    options.onReload({ type: 'css' });
    options.onFirstCompile();

    expect(notifications).toEqual(['watcher message']);
    expect(legacyNotifications).toEqual(['watcher message']);
    expect(errors).toEqual([expectedError]);
    expect(legacyErrors).toEqual([expectedError]);
    expect(reloadEvents).toEqual(['css']);
    expect(firstCompileCount).toBe(1);

    await app.dispose();
    expect(stops.webpack).toHaveBeenCalledTimes(1);
  });

  test('keeps service cleanup on the service fiber when the caller plugin unloads', async () => {
    const app = createBatfishApp({
      projectDirectory: '/mock/project',
      rawConfig: {}
    });
    await app.ready;
    const config = app.ctx.batfishConfig.config;
    const callerFiber = app.ctx.use({
      name: 'caller-plugin',
      inject: ['batfishWatcher'],
      async apply(ctx: any) {
        await ctx.batfishWatcher.watchWebpack(config);
      }
    });
    await callerFiber;
    expect(mockWatchWebpack).toHaveBeenCalledTimes(1);

    await callerFiber.dispose();
    expect(stops.webpack).not.toHaveBeenCalled();

    await app.dispose();
    expect(stops.webpack).toHaveBeenCalledTimes(1);
  });

  test('stops a dev server when its service or app is disposed', async () => {
    const app = createBatfishApp({
      projectDirectory: '/mock/project',
      rawConfig: {}
    });
    await app.ready;
    await app.ctx.batfishServer.startDevServer(
      app.ctx.batfishConfig.config,
      4321
    );
    expect(mockDevServer).toHaveBeenCalledTimes(1);
    await app.dispose();
    expect(stops.devServer).toHaveBeenCalledTimes(1);
  });

  test('exposes config, CSS, and HTML lifecycle events to plugins', async () => {
    const seen: string[] = [];
    const app = createBatfishApp({
      projectDirectory: '/mock/project',
      rawConfig: {},
      plugins: [
        {
          name: 'phase-observer',
          inject: [
            'batfishConfig',
            'batfishWebpack',
            'batfishStylesheets',
            'batfishHtml'
          ],
          apply(ctx: any) {
            ctx.on(
              'batfish/webpack/client-config',
              (config: any, batfishConfig: any) => {
                seen.push(`client:${batfishConfig.outDir}`);
                config.clientTouched = true;
              }
            );
            ctx.on(
              'batfish/webpack/static-config',
              (config: any, batfishConfig: any) => {
                seen.push(`static:${batfishConfig.outDir}`);
                config.staticTouched = true;
              }
            );
            ctx.on('batfish/css/before', () => seen.push('css:before'));
            ctx.on('batfish/css/after', (filename: string | undefined) =>
              seen.push(`css:after:${filename}`)
            );
            ctx.on('batfish/html/before', () => seen.push('html:before'));
            ctx.on('batfish/html/after', () => seen.push('html:after'));
          }
        }
      ]
    });
    await app.ready;
    const config = app.ctx.batfishConfig.config;
    const clientConfig = await app.ctx.batfishWebpack.createClientConfig(
      config
    );
    const staticConfig = await app.ctx.batfishWebpack.createStaticConfig(
      config
    );
    const cssFilename = await app.ctx.batfishStylesheets.compile(config);
    await app.ctx.batfishHtml.build(config, cssFilename);

    expect(clientConfig).toEqual({ target: 'client', clientTouched: true });
    expect(staticConfig).toEqual({ target: 'static', staticTouched: true });
    expect(seen).toEqual([
      'client:/mock/output',
      'static:/mock/output',
      'css:before',
      'css:after:mock-stylesheet.css',
      'html:before',
      'html:after'
    ]);
    await app.dispose();
  });

  test('isolates services and disposal between concurrent apps', async () => {
    const appA = createBatfishApp({
      projectDirectory: '/project-a',
      rawConfig: { outDir: '/output-a' }
    });
    const appB = createBatfishApp({
      projectDirectory: '/project-b',
      rawConfig: { outDir: '/output-b' }
    });
    await Promise.all([appA.ready, appB.ready]);
    expect(appA.ctx).not.toBe(appB.ctx);
    expect(appA.ctx.batfishConfig).not.toBe(appB.ctx.batfishConfig);
    expect(appA.ctx.batfishConfig.outDir).toBe('/output-a');
    expect(appB.ctx.batfishConfig.outDir).toBe('/output-b');

    await appA.dispose();
    expect(appA.ctx.get('batfishReporter')).toBeUndefined();
    expect(appB.ctx.batfishReporter).toBeDefined();
    expect(appB.ctx.batfishConfig.outDir).toBe('/output-b');
    await appB.dispose();
  });

  test('links command emitters to their Cordis app', async () => {
    const emitter = createCommandEmitter({
      projectDirectory: '/mock/project',
      rawConfig: {}
    });
    expect(emitter.app).toBeDefined();
    expect(emitter.ctx).toBe(emitter.app!.ctx);
    await emitter.app!.ready;
    await emitter.dispose!();
    expect(emitter.app!.ctx.get('batfishReporter')).toBeUndefined();
  });
});
