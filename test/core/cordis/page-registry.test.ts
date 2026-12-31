import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createBatfishApp,
  BatfishPageRegistry
} from '../../../packages/core/src/cordis/index';
import type { BatfishPageData } from '@israyyo/batfish-types';

const fixturePages = path.join(process.cwd(), 'test/fixtures/get-pages-data');
const fixturePageFile = path.join(fixturePages, 'index.js');

function createVirtualPage(pagePath: string, marker: string): BatfishPageData {
  return {
    filePath: fixturePageFile,
    path: pagePath,
    frontMatter: { marker }
  };
}

describe('BatfishPageRegistry (batfishPages)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-pages-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  function createAppWithVirtualPage() {
    function virtualPagePlugin(ctx: any) {
      ctx.effect(() =>
        ctx.batfishPages.registerStrategy('virtual', () => ({
          '/virtual/': createVirtualPage('/virtual/', 'virtual')
        }))
      );
    }
    (virtualPagePlugin as any).inject = ['batfishPages'];
    return createBatfishApp({
      rawConfig: {
        pagesDirectory: fixturePages,
        temporaryDirectory: tempDir,
        outputDirectory: path.join(tempDir, 'out'),
        production: false
      },
      validationOptions: { prepareTemporaryDirectory: false },
      plugins: [virtualPagePlugin]
    });
  }

  test('mounts as a core service and registers the filesystem strategy', async () => {
    const app = createBatfishApp({
      rawConfig: {
        pagesDirectory: fixturePages,
        temporaryDirectory: tempDir,
        outputDirectory: path.join(tempDir, 'out'),
        production: false
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    expect(app.ctx.batfishPages).toBeInstanceOf(BatfishPageRegistry);
    expect(app.ctx.batfishPages.listStrategies()).toEqual(['filesystem']);
    await app.dispose();
  });

  test('merges strategies in order and unregisters idempotently', async () => {
    const app = createBatfishApp({
      rawConfig: {
        pagesDirectory: fixturePages,
        temporaryDirectory: tempDir,
        outputDirectory: path.join(tempDir, 'out'),
        production: false
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    const config = app.configService.siteConfig;
    const baseline = await app.ctx.batfishPages.discover(config);
    const originalTitle = baseline['/'].frontMatter.title;

    const disposeVirtual = app.ctx.batfishPages.registerStrategy(
      'virtual',
      () => ({
        '/virtual/': createVirtualPage('/virtual/', 'virtual')
      })
    );
    const disposeOverride = app.ctx.batfishPages.registerStrategy(
      'override',
      () => ({
        '/': {
          ...baseline['/'],
          frontMatter: { ...baseline['/'].frontMatter, title: 'overridden' }
        }
      })
    );
    expect(app.ctx.batfishPages.listStrategies()).toEqual([
      'filesystem',
      'virtual',
      'override'
    ]);
    let pages = await app.ctx.batfishPages.discover(config);
    expect(pages['/virtual/'].frontMatter.marker).toBe('virtual');
    expect(pages['/'].frontMatter.title).toBe('overridden');

    disposeOverride();
    disposeOverride();
    pages = await app.ctx.batfishPages.discover(config);
    expect(pages['/virtual/']).toBeDefined();
    expect(pages['/'].frontMatter.title).toBe(originalTitle);
    disposeVirtual();
    expect(app.ctx.batfishPages.listStrategies()).toEqual(['filesystem']);
    await app.dispose();
  });

  test('plugin-owned strategy is removed on unmount', async () => {
    const app = createAppWithVirtualPage();
    await app.ready;
    const config = app.configService.siteConfig;
    expect(app.ctx.batfishPages.listStrategies()).toEqual([
      'filesystem',
      'virtual'
    ]);
    let pages = await app.ctx.batfishContent.getPagesData(config);
    expect(pages['/virtual/']).toBeDefined();

    const descriptor = app.ctx.batfishPlugins
      .list()
      .find((plugin) => plugin.name.includes('virtualPagePlugin'))!;
    await app.ctx.batfishPlugins.dispose(descriptor.id);
    expect(app.ctx.batfishPages.listStrategies()).toEqual(['filesystem']);
    pages = await app.ctx.batfishContent.getPagesData(config);
    expect(pages['/virtual/']).toBeUndefined();
    await app.dispose();
  });

  test('context module generation uses all registered strategies', async () => {
    const app = createAppWithVirtualPage();
    await app.ready;
    const contextPath = await app.ctx.batfishContent.writeContextModule(
      app.configService.siteConfig
    );
    const context = fs.readFileSync(contextPath, 'utf8');
    expect(context).toContain('"/virtual/"');
    await app.dispose();
  });
});
