import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBatfishApp } from '../../../packages/core/src/cordis/index';
import nonPageFiles from '../../../packages/core/src/build/output/non-page-files';

describe('BatfishAssets public asset registration', () => {
  let tempDir: string;
  let pagesDirectory: string;
  let outputDirectory: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-public-assets-'));
    pagesDirectory = path.join(tempDir, 'pages');
    outputDirectory = path.join(tempDir, 'out');
    fs.mkdirSync(path.join(pagesDirectory, 'nested'), { recursive: true });
    fs.writeFileSync(path.join(pagesDirectory, 'image.png'), 'png');
    fs.writeFileSync(path.join(pagesDirectory, 'nested', 'asset.svg'), 'svg');
    fs.writeFileSync(path.join(pagesDirectory, 'home.js'), 'js');
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  async function createApp() {
    const app = createBatfishApp({
      projectDirectory: tempDir,
      rawConfig: {
        pagesDirectory,
        temporaryDirectory: tempDir,
        outputDirectory,
        production: true
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    return app;
  }

  test('registers copied non-page files as public assets and clears on build start', async () => {
    const app = await createApp();
    await app.ctx.batfishAssets.copy(app.configService.config);

    expect(app.ctx.batfishAssetRegistry.list('public')).toEqual([
      { kind: 'public', source: 'batfishAssets', path: 'image.png' },
      {
        kind: 'public',
        source: 'batfishAssets',
        path: 'nested/asset.svg'
      }
    ]);

    app.ctx.emit('batfish/build/before', app.configService.config);
    expect(app.ctx.batfishAssetRegistry.list('public')).toEqual([]);
    await app.dispose();
  });

  test('tracks dynamically copied and deleted files while watching', async () => {
    const app = await createApp();
    let hooks: any;
    const stopWatch = vi.fn();
    vi.spyOn(nonPageFiles, 'watch').mockImplementation((_config, options) => {
      hooks = options;
      return stopWatch;
    });

    const stop = await app.ctx.batfishAssets.watch(app.configService.config);
    hooks.onCopied(['flat.txt']);
    hooks.onCopied(['nested\\icon.svg']);
    expect(app.ctx.batfishAssetRegistry.list('public')).toEqual([
      { kind: 'public', source: 'batfishAssets', path: 'flat.txt' },
      { kind: 'public', source: 'batfishAssets', path: 'nested/icon.svg' }
    ]);

    hooks.onDeleted('nested/icon.svg');
    expect(app.ctx.batfishAssetRegistry.list('public')).toEqual([
      { kind: 'public', source: 'batfishAssets', path: 'flat.txt' }
    ]);

    stop?.();
    expect(stopWatch).toHaveBeenCalledTimes(1);
    expect(app.ctx.batfishAssetRegistry.list('public')).toEqual([]);
    await app.dispose();
  });

  test('scans compiled asset directories and marks the stylesheet entry', async () => {
    const app = await createApp();
    const assetsDirectory = path.join(outputDirectory, 'assets');
    fs.mkdirSync(path.join(assetsDirectory, 'nested'), { recursive: true });
    fs.writeFileSync(path.join(assetsDirectory, 'app.js'), 'js');
    fs.writeFileSync(path.join(assetsDirectory, 'nested', 'chunk.js'), 'chunk');
    fs.writeFileSync(path.join(assetsDirectory, 'style.css'), 'css');

    app.ctx.batfishAssets.registerCompiledAssets({
      outputDirectory,
      assetsDirectory,
      cssFilename: path.join(assetsDirectory, 'style.css')
    });

    expect(app.ctx.batfishAssetRegistry.list('client')).toEqual([
      { kind: 'client', source: 'batfishWebpack', path: 'assets/app.js' },
      {
        kind: 'client',
        source: 'batfishWebpack',
        path: 'assets/nested/chunk.js'
      }
    ]);
    expect(app.ctx.batfishAssetRegistry.list('stylesheet')).toEqual([
      {
        kind: 'stylesheet',
        source: 'batfishStylesheets',
        path: 'assets/style.css'
      }
    ]);
    await app.dispose();
  });

  test('ignores a missing compiled assets directory', async () => {
    const app = await createApp();
    app.ctx.batfishAssets.registerCompiledAssets({
      outputDirectory,
      assetsDirectory: path.join(outputDirectory, 'missing')
    });
    expect(app.ctx.batfishAssetRegistry.list()).toEqual([]);
    await app.dispose();
  });
});
