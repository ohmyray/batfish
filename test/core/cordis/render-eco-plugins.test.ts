import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createBatfishApp,
  RenderPlugin,
  EcoPlugin
} from '../../../packages/core/src/cordis/index';

describe('RenderPlugin and EcoPlugin', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-render-eco-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  function createApp(siteOrigin?: string) {
    return createBatfishApp({
      projectDirectory: tempDir,
      rawConfig: {
        pagesDirectory: path.join(
          process.cwd(),
          'test/fixtures/get-pages-data'
        ),
        temporaryDirectory: tempDir,
        outputDirectory: path.join(tempDir, 'out'),
        production: false,
        ...(siteOrigin ? { siteOrigin } : {})
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
  }

  test('RenderPlugin renders through batfishHtml, broadcasts lifecycle events, and registers HTML assets', async () => {
    const app = createApp();
    await app.ready;
    expect(app.ctx.batfishRender).toBeInstanceOf(RenderPlugin);
    const config = app.configService.config;
    const outputFile = path.join(config.outputDirectory, 'guide/index.html');
    const buildSpy = vi.spyOn(app.ctx.batfishHtml, 'build').mockResolvedValue({
      totalPages: 1,
      renderedFiles: [outputFile],
      renderedPages: [{ routePath: '/guide/', filePath: outputFile }]
    });
    const events: string[] = [];
    app.ctx.batfishEvents.on('batfish/render/before', () => {
      events.push('before');
    });
    app.ctx.batfishEvents.on('batfish/render/after', () => {
      events.push('after');
    });

    const result = await app.ctx.batfishRender.render(
      config,
      'batfish-styles.css',
      { routes: [] }
    );
    expect(buildSpy).toHaveBeenCalledWith(config, 'batfish-styles.css', {
      routes: []
    });
    expect(events).toEqual(['before', 'after']);
    expect(result?.renderedFiles).toEqual([outputFile]);
    expect(app.ctx.batfishAssetRegistry.list('html')).toEqual([
      {
        path: 'guide/index.html',
        kind: 'html',
        source: 'batfishHtml',
        route: '/guide/'
      }
    ]);
    await app.dispose();
  });

  test('RenderPlugin preserves the two-argument html build call without render options', async () => {
    const app = createApp();
    await app.ready;
    const config = app.configService.config;
    const buildSpy = vi
      .spyOn(app.ctx.batfishHtml, 'build')
      .mockResolvedValue(undefined);
    await app.ctx.batfishRender.render(config, undefined);
    expect(buildSpy).toHaveBeenCalledWith(config, undefined);
    expect(buildSpy.mock.calls[0]).toHaveLength(2);
    await app.dispose();
  });

  test('EcoPlugin generates the sitemap, broadcasts events, and registers the asset', async () => {
    const app = createApp('https://example.com');
    await app.ready;
    expect(app.ctx.batfishEco).toBeInstanceOf(EcoPlugin);
    const config = app.configService.config;
    const sitemapSpy = vi
      .spyOn(app.ctx.batfishOutput, 'generateSitemap')
      .mockResolvedValue(undefined);
    const events: string[] = [];
    app.ctx.batfishEvents.on('batfish/eco/before', () => {
      events.push('before');
    });
    app.ctx.batfishEvents.on('batfish/eco/after', () => {
      events.push('after');
    });

    await app.ctx.batfishEco.generateSitemap(config);
    expect(sitemapSpy).toHaveBeenCalledWith(config);
    expect(events).toEqual(['before', 'after']);
    expect(app.ctx.batfishAssetRegistry.list('sitemap')).toEqual([
      { path: 'sitemap.xml', kind: 'sitemap', source: 'batfishOutput' }
    ]);
    await app.dispose();
  });

  test('EcoPlugin does not register an asset when sitemap generation fails', async () => {
    const app = createApp('https://example.com');
    await app.ready;
    const config = app.configService.config;
    vi.spyOn(app.ctx.batfishOutput, 'generateSitemap').mockRejectedValue(
      new Error('sitemap failed')
    );
    await expect(app.ctx.batfishEco.generateSitemap(config)).rejects.toThrow(
      'sitemap failed'
    );
    expect(app.ctx.batfishAssetRegistry.list('sitemap')).toEqual([]);
    await app.dispose();
  });
});
