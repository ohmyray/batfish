import path from 'node:path';
import {
  createBatfishApp,
  BatfishBuildOrchestrator,
  BatfishOutput,
  RenderPlugin,
  OptimizePlugin,
  EcoPlugin,
  PerformancePlugin,
  HMRBridge,
  DevServerPlugin
} from '../../../packages/core/src/cordis/index';
import { resolveCommand } from '../../../packages/core/src/cordis/command-registry';

describe('P4 plugin composition', () => {
  test('selects production and development plugin sets in the entry layer', () => {
    const build = resolveCommand('build', {}, undefined);
    expect(build.builtinPlugins).toEqual([
      BatfishOutput,
      RenderPlugin,
      OptimizePlugin,
      EcoPlugin,
      PerformancePlugin,
      BatfishBuildOrchestrator
    ]);

    const start = resolveCommand('start', {}, undefined);
    expect(start.builtinPlugins).toEqual([HMRBridge, DevServerPlugin]);

    const writeBabelrc = resolveCommand('write-babelrc', {}, undefined);
    expect(writeBabelrc.builtinPlugins).toEqual([]);

    const defaultProfile = resolveCommand(undefined, {}, undefined);
    expect(defaultProfile.builtinPlugins).toEqual([
      BatfishOutput,
      RenderPlugin,
      OptimizePlugin,
      EcoPlugin,
      PerformancePlugin,
      BatfishBuildOrchestrator
    ]);
  });

  test('production OutputPlugin delegates final output tasks', async () => {
    const app = createBatfishApp({
      projectDirectory: process.cwd(),
      rawConfig: {
        pagesDirectory: path.join(process.cwd(), 'test/core/cordis')
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    const config = app.ctx.batfishConfig.config;
    const sitemapSpy = vi
      .spyOn(app.ctx.batfishHtml, 'generateSitemap')
      .mockResolvedValue(undefined);
    const cleanupSpy = vi
      .spyOn(app.ctx.batfishWorkspace, 'cleanUpTempFiles')
      .mockResolvedValue(undefined);

    await app.ctx.batfishOutput.generateSitemap(config);
    await app.ctx.batfishOutput.cleanUpTempFiles(config);
    expect(sitemapSpy).toHaveBeenCalledWith(config);
    expect(cleanupSpy).toHaveBeenCalledWith(config);
    expect((BatfishBuildOrchestrator as any).inject).toContain('batfishOutput');
    expect((BatfishBuildOrchestrator as any).inject).toContain(
      'batfishPerformance'
    );
    await app.dispose();
  });
});
