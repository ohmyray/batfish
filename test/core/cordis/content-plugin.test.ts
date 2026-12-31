import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createBatfishApp,
  ContentPlugin
} from '../../../packages/core/src/cordis/index';
import BatfishWebpack from '../../../packages/core/src/cordis/services/webpack';
import BatfishServer from '../../../packages/core/src/cordis/services/server';

const fixturePages = path.join(process.cwd(), 'test/fixtures/get-pages-data');

describe('ContentPlugin (batfishContent)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-content-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  function createContentApp() {
    return createBatfishApp({
      rawConfig: {
        pagesDirectory: fixturePages,
        temporaryDirectory: tempDir,
        outputDirectory: path.join(tempDir, 'out'),
        production: false
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
  }

  test('mounts as a built-in plugin and is injected by webpack and server services', async () => {
    const app = createContentApp();
    await app.ready;
    const content = app.ctx.batfishContent as ContentPlugin;
    expect(content).toBeInstanceOf(ContentPlugin);
    expect((ContentPlugin as any).inject).toEqual([
      'batfishReporter',
      'batfishPages'
    ]);
    expect((BatfishWebpack as any).inject).toContain('batfishContent');
    expect((BatfishServer as any).inject).toContain('batfishContent');
    expect(
      app.ctx.batfishPlugins
        .list()
        .some((plugin) => plugin.component === ContentPlugin)
    ).toBe(true);
    await app.dispose();
  });

  test('writes the context module through owned caches, emits events, and resets on build start', async () => {
    const app = createContentApp();
    await app.ready;
    const config = app.configService.siteConfig;
    const content = app.ctx.batfishContent as ContentPlugin;
    const events: string[] = [];
    const offBefore = app.ctx.on('batfish/content/before', () => {
      events.push('before');
    });
    const offAfter = app.ctx.on('batfish/content/after', () => {
      events.push('after');
    });

    const contextPath = await content.writeContextModule(config);
    expect(fs.existsSync(contextPath)).toBe(true);
    expect(path.dirname(contextPath)).toBe(tempDir);
    expect(events).toEqual(['before', 'after']);
    expect(content.cacheEntryCount).toBeGreaterThan(0);

    const pages = await content.getPagesData(config);
    expect(Object.keys(pages).length).toBeGreaterThan(0);

    app.ctx.emit('batfish/build/before', config);
    expect(content.cacheEntryCount).toBe(0);
    offBefore();
    offAfter();
    await app.dispose();
  });

  test('server delegates page discovery to ContentPlugin and unmount tears down service', async () => {
    const app = createContentApp();
    await app.ready;
    const config = app.configService.siteConfig;
    const content = app.ctx.batfishContent as ContentPlugin;
    const spy = vi.spyOn(content, 'getPagesData');
    const pages = await app.ctx.batfishServer.getPagesData(config);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(Object.keys(pages).length).toBeGreaterThan(0);
    await content.writeContextModule(config);
    expect(content.cacheEntryCount).toBeGreaterThan(0);

    const descriptor = app.ctx.batfishPlugins
      .list()
      .find((plugin) => plugin.component === ContentPlugin);
    expect(descriptor).toBeDefined();
    await app.ctx.batfishPlugins.dispose(descriptor!.id);
    expect(app.ctx.get('batfishContent')).toBeUndefined();
    expect(content.isDisposed).toBe(true);
    expect(content.cacheEntryCount).toBe(0);
    await app.dispose();
  });
});
