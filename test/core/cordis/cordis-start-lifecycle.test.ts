import {
  createBatfishApp,
  DevServerPlugin
} from '../../../packages/core/src/cordis/index';
import compileStylesheets from '../../../packages/core/src/build/css/compile-stylesheets';
import watchCss from '../../../packages/core/src/watch/watch-css';
import watchWebpack from '../../../packages/core/src/watch/watch-webpack';
import maybeClearOutputDirectory from '../../../packages/core/src/build/output/maybe-clear-output-directory';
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

const stops = {
  css: vi.fn(),
  webpack: vi.fn(),
  assets: vi.fn(),
  devServer: vi.fn()
};

vi.mock('../../../packages/core/src/server/get-port', () => ({
  default: {
    getPort: vi.fn(() => Promise.resolve(6666)),
    portInUsageMessages: vi.fn(() => Promise.resolve([]))
  }
}));

vi.mock('../../../packages/core/src/build/css/compile-stylesheets', () => ({
  default: vi.fn(() => Promise.resolve('mock-stylesheet.css'))
}));

vi.mock('../../../packages/core/src/watch/watch-css', () => ({
  default: vi.fn(() => stops.css)
}));

vi.mock('../../../packages/core/src/watch/watch-webpack', () => ({
  default: vi.fn(() => stops.webpack)
}));

vi.mock('../../../packages/core/src/server/dev-server', () => ({
  default: vi.fn(() =>
    Promise.resolve({
      exit: stops.devServer
    })
  )
}));

vi.mock('../../../packages/core/src/build/output/non-page-files', () => ({
  default: {
    watch: vi.fn(() => stops.assets),
    copy: vi.fn(() => Promise.resolve())
  }
}));

vi.mock(
  '../../../packages/core/src/build/output/maybe-clear-output-directory',
  () => ({
    default: vi.fn(() => Promise.resolve())
  })
);

vi.mock('../../../packages/core/src/config/validate-config', () => {
  const fn: any = vi.fn(() => fn.mockValidatedConfig);
  fn.mockValidatedConfig = {
    port: 6666,
    publicAssetsPath: 'assets',
    outputDirectory: '/mock/output',
    pagesDirectory: '/mock/pages',
    stylesheets: [],
    verbose: false
  };
  return { default: fn };
});

describe('Cordis start lifecycle', () => {
  beforeEach(() => {
    Object.values(stops).forEach((stop) => stop.mockClear());
    mockcompileStylesheets.mockClear();
    mockwatchCss.mockClear();
    mockwatchWebpack.mockClear();
    mockmaybeClearOutputDirectory.mockClear();
    mockvalidateConfig.mockClear();
    mockdevServer.mockClear();
    mocknonPageFiles.copy.mockClear();
    mocknonPageFiles.watch.mockClear();
  });

  test('disposes dev server and all watchers when the context is disposed', async () => {
    const app = createBatfishApp({
      command: 'start',
      rawConfig: {},
      projectDirectory: '/mock/project'
    });
    await app.ready;

    expect(mockmaybeClearOutputDirectory).toHaveBeenCalledTimes(1);
    expect(mockcompileStylesheets).toHaveBeenCalledTimes(1);
    expect(mockdevServer).toHaveBeenCalledWith(
      mockvalidateConfig.mockValidatedConfig,
      6666
    );
    expect(mocknonPageFiles.copy).toHaveBeenCalledTimes(1);
    expect(mockwatchCss).toHaveBeenCalledTimes(1);
    expect(mocknonPageFiles.watch).toHaveBeenCalledTimes(1);
    expect(mockwatchWebpack).toHaveBeenCalledTimes(1);
    expect(app.ctx.get('batfishHmr')).toBeDefined();
    expect(app.ctx.get('batfishDevServer')).toBeDefined();
    expect(app.ctx.get('batfishOutput')).toBeUndefined();
    expect(app.ctx.get('batfishBuildOrchestrator')).toBeUndefined();
    expect(app.ctx.get('batfishContent')).toBeDefined();

    await app.dispose();

    expect(stops.devServer).toHaveBeenCalledTimes(1);
    expect(stops.css).toHaveBeenCalledTimes(1);
    expect(stops.assets).toHaveBeenCalledTimes(1);
    expect(stops.webpack).toHaveBeenCalledTimes(1);
    expect(app.ctx.get('batfishWatcher')).toBeUndefined();
    expect(app.ctx.get('batfishServer')).toBeUndefined();
  });

  test('emits ready after first compile and forwards reload events to the dev server', async () => {
    const reload = vi.fn();
    mockdevServer.mockResolvedValueOnce({
      port: 6666,
      reload,
      exit: stops.devServer
    });
    const app = createBatfishApp({
      command: 'start',
      rawConfig: {},
      projectDirectory: '/mock/project'
    });
    const readyPorts: number[] = [];
    app.ctx.on('batfish/start/ready', (port) => readyPorts.push(port));
    await app.ready;

    const options = mockwatchWebpack.mock.calls[0][1];
    expect(options.onFirstCompile).toBeTypeOf('function');
    options.onFirstCompile();
    expect(readyPorts).toEqual([6666]);

    options.onReload({ type: 'css' });
    expect(reload).toHaveBeenCalledWith({ type: 'css' });

    await app.dispose();
  });

  test('stops dev resources and detaches HMR when DevServerPlugin unmounts', async () => {
    const app = createBatfishApp({
      command: 'start',
      rawConfig: {},
      projectDirectory: '/mock/project'
    });
    await app.ready;
    const descriptor = app.ctx.batfishPlugins
      .list()
      .find((plugin) => plugin.component === DevServerPlugin);
    expect(descriptor).toBeDefined();
    expect((app.ctx.batfishHmr as any).attachedServer).toBeDefined();

    await app.ctx.batfishPlugins.dispose(descriptor!.id);
    expect(stops.devServer).toHaveBeenCalledTimes(1);
    expect(stops.css).toHaveBeenCalledTimes(1);
    expect(stops.assets).toHaveBeenCalledTimes(1);
    expect(stops.webpack).toHaveBeenCalledTimes(1);
    expect((app.ctx.batfishHmr as any).attachedServer).toBeUndefined();
    expect(app.ctx.get('batfishHmr')).toBeDefined();

    await app.dispose();
    expect(stops.devServer).toHaveBeenCalledTimes(1);
    expect(stops.css).toHaveBeenCalledTimes(1);
    expect(stops.assets).toHaveBeenCalledTimes(1);
    expect(stops.webpack).toHaveBeenCalledTimes(1);
  });
});
