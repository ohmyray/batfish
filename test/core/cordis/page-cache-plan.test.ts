import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBatfishApp } from '../../../packages/core/src/cordis/index';

const mocks = vi.hoisted(() => ({
  readRouteManifest: vi.fn(),
  shouldUsePageCacheCssUrlPlaceholder: vi.fn(),
  computePageCacheKeys: vi.fn(),
  getPageCacheDirectory: vi.fn(),
  getPageTemplateCacheDirectory: vi.fn(),
  isPageCacheComplete: vi.fn(),
  prunePageCache: vi.fn()
}));

vi.mock(
  '../../../packages/core/src/build/cache/html-cache',
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import('../../../packages/core/src/build/cache/html-cache')
    >();
    return { ...actual, ...mocks };
  }
);

describe('RenderPlugin page cache planning', () => {
  let tempDir: string;
  let assetsDirectory: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-page-cache-'));
    assetsDirectory = path.join(tempDir, 'out', 'assets');
    fs.mkdirSync(assetsDirectory, { recursive: true });
    fs.writeFileSync(
      path.join(assetsDirectory, 'assets.json'),
      JSON.stringify({ manifest: { js: 'manifest.js' } })
    );
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.prunePageCache.mockResolvedValue(undefined);
    mocks.isPageCacheComplete.mockResolvedValue(true);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function createApp() {
    const app = createBatfishApp({
      projectDirectory: tempDir,
      rawConfig: {
        pagesDirectory: path.join(
          process.cwd(),
          'test/fixtures/get-pages-data'
        ),
        temporaryDirectory: tempDir,
        outputDirectory: path.join(tempDir, 'out'),
        production: true,
        incremental: true,
        stylesheets: [
          path.join(process.cwd(), 'test/fixtures/stylesheets/a.css')
        ]
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    return app;
  }

  test('plans route and template page caches and prunes stale entries', async () => {
    const app = await createApp();
    const config = app.configService.config;
    const routes = [{ routePath: '/' }];
    mocks.readRouteManifest.mockResolvedValue(routes);
    mocks.shouldUsePageCacheCssUrlPlaceholder.mockReturnValue(true);
    mocks.computePageCacheKeys
      .mockReturnValueOnce({ '/': 'route-key' })
      .mockReturnValueOnce({ '/': 'template-key' });
    mocks.getPageCacheDirectory.mockReturnValue('/cache/pages');
    mocks.getPageTemplateCacheDirectory.mockReturnValue('/cache/template');

    const plan = await app.ctx.batfishRender.planPageCache({
      config,
      cssFilename: '/out/assets/style.css',
      clientChunkHashes: { app: 'hash' },
      assetsDirectory,
      shouldInlineCss: true,
      deferStaticCompilation: true
    });

    expect(plan).toEqual({
      pageCache: {
        cacheDirectory: '/cache/pages',
        routeKeys: { '/': 'route-key' },
        templateCacheDirectory: '/cache/template',
        templateRouteKeys: { '/': 'template-key' },
        inlineCssTemplate: true
      },
      routes,
      pageCacheComplete: true,
      templateCacheComplete: true
    });
    expect(mocks.computePageCacheKeys).toHaveBeenNthCalledWith(
      1,
      config,
      expect.objectContaining({
        clientChunkHashes: { app: 'hash' },
        assets: { manifest: { js: 'manifest.js' } },
        cssFilename: '/out/assets/style.css',
        cssUrlPlaceholder: true,
        routes
      })
    );
    expect(mocks.prunePageCache).toHaveBeenCalledWith('/cache/template', {
      '/': 'template-key'
    });
    expect(mocks.prunePageCache).toHaveBeenCalledWith('/cache/pages', {
      '/': 'route-key'
    });
    await app.dispose();
  });

  test('returns an empty plan when no route cache keys are available', async () => {
    const app = await createApp();
    const config = app.configService.config;
    const routes = [{ routePath: '/' }];
    mocks.readRouteManifest.mockResolvedValue(routes);
    mocks.shouldUsePageCacheCssUrlPlaceholder.mockReturnValue(false);
    mocks.computePageCacheKeys.mockReturnValue({});

    const plan = await app.ctx.batfishRender.planPageCache({
      config,
      clientChunkHashes: {},
      assetsDirectory,
      shouldInlineCss: false,
      deferStaticCompilation: false
    });

    expect(plan).toEqual({
      routes,
      pageCacheComplete: false,
      templateCacheComplete: false
    });
    expect(mocks.prunePageCache).not.toHaveBeenCalled();
    await app.dispose();
  });

  test('continues planning when assets.json is missing', async () => {
    fs.rmSync(path.join(assetsDirectory, 'assets.json'));
    const app = await createApp();
    const config = app.configService.config;
    mocks.readRouteManifest.mockResolvedValue([]);
    mocks.shouldUsePageCacheCssUrlPlaceholder.mockReturnValue(false);
    mocks.computePageCacheKeys.mockReturnValue({});

    await app.ctx.batfishRender.planPageCache({
      config,
      clientChunkHashes: {},
      assetsDirectory,
      shouldInlineCss: false,
      deferStaticCompilation: false
    });

    expect(mocks.computePageCacheKeys).toHaveBeenCalledWith(
      config,
      expect.objectContaining({ assets: undefined })
    );
    await app.dispose();
  });
});
