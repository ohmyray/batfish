import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createBatfishApp,
  BatfishAssetRegistry
} from '../../../packages/core/src/cordis/index';

const fixturePages = path.join(process.cwd(), 'test/fixtures/get-pages-data');

describe('BatfishAssetRegistry (batfishAssetRegistry)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-assets-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  function createApp() {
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

  test('registers, filters, and disposes assets idempotently', async () => {
    const app = createApp();
    await app.ready;
    expect(app.ctx.batfishAssetRegistry).toBeInstanceOf(BatfishAssetRegistry);
    const dispose = app.ctx.batfishAssetRegistry.register({
      path: 'assets\\app.js',
      kind: 'client',
      source: 'test'
    });
    app.ctx.batfishAssetRegistry.register({
      path: 'index.html',
      kind: 'html',
      route: '/'
    });
    expect(app.ctx.batfishAssetRegistry.list()).toEqual([
      { path: 'assets/app.js', kind: 'client', source: 'test' },
      { path: 'index.html', kind: 'html', route: '/' }
    ]);
    expect(app.ctx.batfishAssetRegistry.list('html')).toEqual([
      { path: 'index.html', kind: 'html', route: '/' }
    ]);
    dispose();
    dispose();
    expect(app.ctx.batfishAssetRegistry.list('client')).toEqual([]);
    await app.dispose();
  });

  test('clears on build start and when the service is disposed', async () => {
    const app = createApp();
    await app.ready;
    const registry = app.ctx.batfishAssetRegistry;
    registry.register({ path: 'index.html', kind: 'html' });
    app.ctx.emit('batfish/build/before', app.configService.siteConfig);
    expect(registry.list()).toEqual([]);
    registry.register({ path: 'sitemap.xml', kind: 'sitemap' });
    await app.dispose();
    expect(registry.list()).toEqual([]);
  });

  test('rejects assets without a path or kind', async () => {
    const app = createApp();
    await app.ready;
    expect(() =>
      app.ctx.batfishAssetRegistry.register({ path: '', kind: 'client' })
    ).toThrow(TypeError);
    expect(() =>
      app.ctx.batfishAssetRegistry.register({
        path: 'x.js',
        kind: '' as any
      })
    ).toThrow(TypeError);
    await app.dispose();
  });

  test('replaces duplicate paths and ignores stale disposers', async () => {
    const app = createApp();
    await app.ready;
    const registry = app.ctx.batfishAssetRegistry;
    const disposeOld = registry.register({
      path: 'assets\\app.js',
      kind: 'client',
      source: 'first'
    });
    const disposeNew = registry.register({
      path: 'assets/app.js',
      kind: 'client',
      source: 'second'
    });
    expect(registry.list()).toEqual([
      { path: 'assets/app.js', kind: 'client', source: 'second' }
    ]);

    disposeOld();
    expect(registry.list()).toEqual([
      { path: 'assets/app.js', kind: 'client', source: 'second' }
    ]);
    disposeNew();
    expect(registry.list()).toEqual([]);
    await app.dispose();
  });
});
