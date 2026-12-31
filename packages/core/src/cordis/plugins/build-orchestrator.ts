import type { BatfishBuildOrchestratorContract } from '@israyyo/batfish-types';

import { Service } from 'cordis';
import type { Context } from 'cordis';
import appendTaskTime from '../../shared/time/append-task-time';
import now from '../../shared/time/now';
import { runBuildCompilationStages } from '../helpers/build-compilation-stages';
import { createIncrementalBuildPlan } from '../helpers/build-incremental';
import { createBuildProgressTracker } from '../helpers/build-progress';
import { runBuildOutputStages } from '../helpers/build-output-stages';

export default class BatfishBuildOrchestrator
  extends Service
  implements BatfishBuildOrchestratorContract
{
  static inject = [
    'batfishConfig',
    'batfishReporter',
    'batfishWorkspace',
    'batfishWebpack',
    'batfishStylesheets',
    'batfishAssets',
    'batfishHtml',
    'batfishRender',
    'batfishOptimize',
    'batfishEco',
    'batfishOutput',
    'batfishAssetRegistry',
    'batfishBuildCache',
    'batfishPerformance'
  ];

  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishBuildOrchestrator');
    this.serviceContext = ctx;
  }

  run(): Promise<void> {
    return runBuildOrchestration(this.serviceContext);
  }
}

async function runBuildOrchestration(ctx: Context): Promise<void> {
  const configService = ctx.batfishConfig;
  const batfishConfig = configService.config;
  const reporter = ctx.batfishReporter;
  const performance = ctx.batfishPerformance;
  const emitNotification = (message: string) => reporter.notify(message);
  const emitError = (error: unknown) => reporter.error(error);

  try {
    performance.beginBuild({
      incremental: Boolean(batfishConfig.incremental),
      production: Boolean(batfishConfig.production)
    });
    ctx.emit('batfish/build/before', batfishConfig);

    const stylesheetsIsEmpty = configService.stylesheetsIsEmpty;
    const shouldInlineCss = configService.shouldInlineCss;
    const shouldGenerateSitemap = configService.shouldGenerateSitemap;
    const progress = createBuildProgressTracker({
      stylesheetsIsEmpty,
      shouldInlineCss,
      shouldGenerateSitemap,
      emitProgress: (update) => reporter.progress(update),
      emitNotification
    });
    const reportProgress = progress.report;
    const buildStartTime = now();
    setImmediate(() => {
      emitNotification('Starting build ...');
      reportProgress('Starting build ...');
    });

    const dependencyPaths = new Set<string>();
    let deferStaticCompilation = false;
    let reusableClientCacheKey: string | undefined;
    if (batfishConfig.incremental) {
      const stateCheck = await performance.measureStage(
        'incremental-state-check',
        () =>
          ctx.batfishBuildCache.checkBuildState({
            config: batfishConfig,
            projectDirectory: configService.projectDirectory,
            rawConfig: configService.rawConfig
          })
      );
      if (stateCheck) {
        const incrementalPlan = createIncrementalBuildPlan(stateCheck, {
          webpackStats: batfishConfig.webpackStats
        });
        // Keep compiler dependencies from the previous full build when the
        // static bundle is skipped below, so the no-change fast path still
        // notices changes to static-only inputs.
        incrementalPlan.dependencies.forEach((dependency) => {
          dependencyPaths.add(dependency);
        });
        if (incrementalPlan.upToDate) {
          performance.recordStage({
            name: 'cache-restore',
            durationMs: 0,
            status: 'cached',
            metadata: { upToDate: true }
          });
          await performance.finishBuild();
          ctx.emit('batfish/build/after', batfishConfig);
          emitNotification('Reused cached static HTML.');
          progress.finish('Build complete');
          emitNotification(appendTaskTime('Finished build', buildStartTime));
          reporter.done();
          return;
        }
        deferStaticCompilation = incrementalPlan.canDeferStatic;
        reusableClientCacheKey = incrementalPlan.reusableClientCacheKey;
      }
    }

    const compilation = await runBuildCompilationStages({
      configService,
      workspace: ctx.batfishWorkspace,
      webpack: ctx.batfishWebpack,
      stylesheets: ctx.batfishStylesheets,
      assets: ctx.batfishAssets,
      html: ctx.batfishHtml,
      buildCache: ctx.batfishBuildCache,
      render: ctx.batfishRender,
      performance,
      progress,
      dependencyPaths,
      deferStaticCompilation,
      reusableClientCacheKey,
      shouldInlineCss,
      emitNotification
    });

    await runBuildOutputStages({
      configService,
      render: ctx.batfishRender,
      optimize: ctx.batfishOptimize,
      eco: ctx.batfishEco,
      output: ctx.batfishOutput,
      buildCache: ctx.batfishBuildCache,
      performance,
      progress,
      renderPreparation: compilation.renderPreparation,
      pageCacheOptions: compilation.pageCacheOptions,
      cssFilename: compilation.cssFilename,
      dependencyPaths,
      clientCacheKey: compilation.clientCacheKey,
      shouldInlineCss,
      shouldGenerateSitemap,
      emitNotification
    });

    await performance.finishBuild();
    ctx.emit('batfish/build/after', batfishConfig);
    progress.finish('Build complete');
    emitNotification(appendTaskTime('Finished build', buildStartTime));
    reporter.done();
  } catch (error) {
    try {
      await performance.finishBuild();
    } catch {
      // Preserve the original build error if report finalization fails.
    }
    emitError(error);
  }
}
