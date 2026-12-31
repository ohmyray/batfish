import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createBatfishApp,
  createRuntime,
  BatfishBuildOrchestrator,
  buildPlugin
} from '../../../packages/core/src/cordis/index';
import { resolveCommand } from '../../../packages/core/src/cordis/command-registry';

const pagesDirectory = path.join(process.cwd(), 'test/core/cordis');

describe('BuildOrchestrator built-in plugin', () => {
  test('kernel exposes runtime.start() and mounts the orchestrator only on start', async () => {
    const runtime = createRuntime({
      rawConfig: { pagesDirectory },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    expect(typeof runtime.start).toBe('function');
    expect(runtime.ctx.get('batfishBuildOrchestrator')).toBeUndefined();

    await runtime.start();
    expect(runtime.ctx.get('batfishBuildOrchestrator')).toBeInstanceOf(
      BatfishBuildOrchestrator
    );
    await runtime.ctx.fiber.dispose();
  });

  test('build command plugin delegates to batfishBuildOrchestrator.run()', async () => {
    const app = createBatfishApp({
      rawConfig: { pagesDirectory },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    const run = vi
      .spyOn(app.ctx.batfishBuildOrchestrator, 'run')
      .mockResolvedValue(undefined);
    await app.ctx.batfishPlugins.use(buildPlugin);
    expect(run).toHaveBeenCalledTimes(1);
    await app.dispose();
  });

  test('registers build output assets in batfishAssetRegistry', async () => {
    const tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-build-assets-')
    );
    const outputDirectory = path.join(tempDir, 'out');
    const assetsDirectory = path.join(outputDirectory, 'assets');
    fs.mkdirSync(assetsDirectory, { recursive: true });
    fs.writeFileSync(path.join(assetsDirectory, 'app.js'), 'console.log(1);');
    fs.writeFileSync(
      path.join(assetsDirectory, 'batfish-styles.css'),
      'body{}'
    );
    const pageFile = path.join(outputDirectory, 'guide.html');
    fs.writeFileSync(pageFile, '<html></html>');
    const app = createBatfishApp({
      projectDirectory: tempDir,
      rawConfig: {
        pagesDirectory: path.join(
          process.cwd(),
          'test/fixtures/get-pages-data'
        ),
        temporaryDirectory: tempDir,
        outputDirectory,
        stylesheets: [
          path.join(process.cwd(), 'test/fixtures/stylesheets/a.css')
        ],
        production: false
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    try {
      const stats = {
        startTime: Date.now(),
        endTime: Date.now(),
        compilation: {},
        toJson: () => ({}),
        toString: () => '',
        hasErrors: () => false
      };
      vi.spyOn(app.ctx.batfishWorkspace, 'clearOutput').mockResolvedValue(
        undefined
      );
      vi.spyOn(app.ctx.batfishWebpack, 'createClientConfig').mockResolvedValue(
        {}
      );
      vi.spyOn(app.ctx.batfishWebpack, 'createStaticConfig').mockResolvedValue(
        {}
      );
      vi.spyOn(app.ctx.batfishWebpack, 'compile').mockResolvedValue(
        stats as any
      );
      vi.spyOn(app.ctx.batfishStylesheets, 'compile').mockResolvedValue(
        path.join(assetsDirectory, 'batfish-styles.css')
      );
      vi.spyOn(app.ctx.batfishAssets, 'copy').mockResolvedValue(undefined);
      vi.spyOn(app.ctx.batfishHtml, 'build').mockResolvedValue({
        totalPages: 1,
        renderedFiles: [pageFile],
        renderedPages: [{ routePath: '/guide/', filePath: pageFile }]
      } as any);
      vi.spyOn(app.ctx.batfishOutput, 'cleanUpTempFiles').mockResolvedValue(
        undefined
      );
      const errorSpy = vi.spyOn(app.ctx.batfishReporter, 'error');

      await app.ctx.batfishBuildOrchestrator.run();
      expect(errorSpy).not.toHaveBeenCalled();
      expect(app.ctx.batfishAssetRegistry.list('client')).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: 'assets/app.js' })
        ])
      );
      expect(app.ctx.batfishAssetRegistry.list('stylesheet')).toEqual([
        expect.objectContaining({
          path: 'assets/batfish-styles.css',
          source: 'batfishStylesheets'
        })
      ]);
      expect(app.ctx.batfishAssetRegistry.list('html')).toEqual([
        {
          path: 'guide.html',
          kind: 'html',
          source: 'batfishHtml',
          route: '/guide/'
        }
      ]);
      const performanceReport = app.ctx.batfishPerformance.getReport();
      expect(performanceReport.completed).toBe(true);
      expect(performanceReport.stages.map((stage) => stage.name)).toEqual(
        expect.arrayContaining([
          'bundle-client',
          'compile-static',
          'css-compile',
          'copy-assets',
          'render-html',
          'optimize-html',
          'cleanup-temp'
        ])
      );
    } finally {
      await app.dispose();
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  test('command defaults are resolved outside the kernel', () => {
    expect(resolveCommand('build', {}, undefined).rawConfig.production).toBe(
      true
    );
    expect(
      resolveCommand('build', { production: false }, undefined).rawConfig
        .production
    ).toBe(false);
    const babel = resolveCommand('write-babelrc', {}, undefined);
    expect(babel.rawConfig.production).toBe(false);
    expect(babel.validationOptions).toEqual({
      prepareTemporaryDirectory: false
    });
  });
});
