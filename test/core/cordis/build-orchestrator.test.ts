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
