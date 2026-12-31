import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createBatfishApp,
  OptimizePlugin
} from '../../../packages/core/src/cordis/index';

const { finalizeRenderedHtml } = vi.hoisted(() => ({
  finalizeRenderedHtml: vi.fn()
}));

vi.mock('../../../packages/core/src/build/cache/html-cache', () => ({
  finalizeRenderedHtml
}));

describe('OptimizePlugin', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-optimize-'));
    finalizeRenderedHtml.mockReset();
    finalizeRenderedHtml.mockResolvedValue(undefined);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  function createApp() {
    return createBatfishApp({
      projectDirectory: tempDir,
      rawConfig: {
        pagesDirectory: path.join(
          process.cwd(),
          'test/fixtures/get-pages-data'
        ),
        temporaryDirectory: tempDir,
        outputDirectory: path.join(tempDir, 'out'),
        production: true,
        stylesheets: [
          path.join(process.cwd(), 'test/fixtures/stylesheets/a.css')
        ]
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
  }

  test('inlines CSS with rendered files and emits optimize lifecycle events', async () => {
    const app = createApp();
    await app.ready;
    expect(app.ctx.batfishOptimize).toBeInstanceOf(OptimizePlugin);
    const config = app.configService.config;
    const inlineSpy = vi
      .spyOn(app.ctx.batfishHtml, 'inlineCss')
      .mockResolvedValue(undefined);
    const notifySpy = vi.spyOn(app.ctx.batfishReporter, 'notify');
    const events: string[] = [];
    app.ctx.batfishEvents.on('batfish/optimize/before', () => {
      events.push('before');
    });
    app.ctx.batfishEvents.on('batfish/optimize/after', () => {
      events.push('after');
    });

    const result = await app.ctx.batfishOptimize.optimize({
      config,
      cssFilename: '/out/assets/style.css',
      renderedFiles: ['/out/index.html', '/out/guide/index.html'],
      shouldInlineCss: true
    });

    expect(result).toEqual({
      inlineCssPerformed: true,
      finalizedPageCache: false
    });
    expect(inlineSpy).toHaveBeenCalledTimes(1);
    expect(inlineSpy.mock.calls[0][0]).toBe(config.outputDirectory);
    expect(inlineSpy.mock.calls[0][1]).toBe('/out/assets/style.css');
    expect(inlineSpy.mock.calls[0][2]).toMatchObject({
      verbose: config.verbose,
      minified: config.production,
      onlyFiles: ['/out/index.html', '/out/guide/index.html']
    });
    expect(
      notifySpy.mock.calls.some(
        ([message]) => message === 'Inlining css in static html ...'
      )
    ).toBe(true);
    expect(
      notifySpy.mock.calls.some(([message]) =>
        /^Finished inlining CSS in static HTML in .+$/.test(message)
      )
    ).toBe(true);
    expect(events).toEqual(['before', 'after']);
    expect(finalizeRenderedHtml).not.toHaveBeenCalled();
    await app.dispose();
  });

  test('skips inline CSS when template pages already inline it', async () => {
    const app = createApp();
    await app.ready;
    const config = app.configService.config;
    const inlineSpy = vi.spyOn(app.ctx.batfishHtml, 'inlineCss');
    const result = await app.ctx.batfishOptimize.optimize({
      config,
      cssFilename: '/out/assets/style.css',
      renderedFiles: ['/out/index.html'],
      templateInlineCssApplied: true,
      shouldInlineCss: true
    });
    expect(result).toEqual({
      inlineCssPerformed: false,
      finalizedPageCache: false
    });
    expect(inlineSpy).not.toHaveBeenCalled();
    await app.dispose();
  });

  test('skips inline CSS when no pages were rendered', async () => {
    const app = createApp();
    await app.ready;
    const config = app.configService.config;
    const inlineSpy = vi.spyOn(app.ctx.batfishHtml, 'inlineCss');
    const result = await app.ctx.batfishOptimize.optimize({
      config,
      cssFilename: '/out/assets/style.css',
      renderedFiles: [],
      shouldInlineCss: true
    });
    expect(result.inlineCssPerformed).toBe(false);
    expect(inlineSpy).not.toHaveBeenCalled();
    await app.dispose();
  });

  test('finalizes the incremental page cache with render metadata', async () => {
    const app = createApp();
    await app.ready;
    const config = app.configService.config;
    const renderedPages = [
      { routePath: '/', filePath: '/out/index.html', cacheKey: 'key' }
    ];
    const result = await app.ctx.batfishOptimize.optimize({
      config,
      renderedFiles: ['/out/index.html'],
      renderedPages,
      manifestJs: 'manifest-js',
      cssUrl: '/assets/style.css',
      cssUrlPlaceholder: true,
      pageCacheDirectory: '/tmp/batfish-page-cache',
      shouldInlineCss: false
    });
    expect(result).toEqual({
      inlineCssPerformed: false,
      finalizedPageCache: true
    });
    expect(finalizeRenderedHtml).toHaveBeenCalledWith({
      cacheDirectory: '/tmp/batfish-page-cache',
      entries: renderedPages,
      renderedFiles: ['/out/index.html'],
      manifestJs: 'manifest-js',
      cssUrl: '/assets/style.css',
      cssUrlPlaceholder: true
    });
    await app.dispose();
  });
});
