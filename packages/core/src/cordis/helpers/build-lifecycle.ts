import type {
  BatfishAssetsContract,
  BatfishBuildCacheContract,
  BatfishConfig,
  BatfishConfigServiceContract,
  BatfishEcoContract,
  BatfishHtmlContract,
  BatfishOptimizeContract,
  BatfishOutputContract,
  BatfishPerformanceContract,
  BatfishRenderContract,
  BatfishReporterContract,
  BatfishStylesheetsContract,
  BatfishWebpackContract,
  BatfishWorkspaceContract
} from '@israyyo/batfish-types';
import appendTaskTime from '../../shared/time/append-task-time';
import now from '../../shared/time/now';
import { runBuildCompilationStages } from './build-compilation-stages';
import { createIncrementalBuildPlan } from './build-incremental';
import { createBuildProgressTracker } from './build-progress';
import { runBuildOutputStages } from './build-output-stages';

export interface BatfishBuildLifecycleInput {
  configService: BatfishConfigServiceContract;
  reporter: BatfishReporterContract;
  workspace: BatfishWorkspaceContract;
  webpack: BatfishWebpackContract;
  stylesheets: BatfishStylesheetsContract;
  assets: BatfishAssetsContract;
  html: BatfishHtmlContract;
  render: BatfishRenderContract;
  optimize: BatfishOptimizeContract;
  eco: BatfishEcoContract;
  output: BatfishOutputContract;
  buildCache: BatfishBuildCacheContract;
  performance: BatfishPerformanceContract;
  emitBeforeBuild(config: BatfishConfig): void;
  emitAfterBuild(config: BatfishConfig): void;
}

/**
 * Run one build lifecycle: initialize performance/progress state, resolve the
 * incremental fast path, delegate compilation and output stage groups, and
 * finalize notifications, events, and error handling in the legacy order.
 */
export async function runBuildLifecycle(
  input: BatfishBuildLifecycleInput
): Promise<void> {
  const {
    configService,
    reporter,
    workspace,
    webpack,
    stylesheets,
    assets,
    html,
    render,
    optimize,
    eco,
    output,
    buildCache,
    performance,
    emitBeforeBuild,
    emitAfterBuild
  } = input;
  const batfishConfig = configService.config;
  const emitNotification = (message: string) => reporter.notify(message);
  const emitError = (error: unknown) => reporter.error(error);

  try {
    performance.beginBuild({
      incremental: Boolean(batfishConfig.incremental),
      production: Boolean(batfishConfig.production)
    });
    emitBeforeBuild(batfishConfig);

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
          buildCache.checkBuildState({
            config: batfishConfig,
            projectDirectory: configService.projectDirectory,
            rawConfig: configService.rawConfig
          })
      );
      if (stateCheck) {
        const incrementalPlan = createIncrementalBuildPlan(stateCheck, {
          webpackStats: batfishConfig.webpack.stats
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
          emitAfterBuild(batfishConfig);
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
      workspace,
      webpack,
      stylesheets,
      assets,
      html,
      buildCache,
      render,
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
      render,
      optimize,
      eco,
      output,
      buildCache,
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
    emitAfterBuild(batfishConfig);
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
