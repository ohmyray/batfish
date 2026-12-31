import type {
  BatfishAssetsContract,
  BatfishBuildCacheContract,
  BatfishConfigServiceContract,
  BatfishHtmlContract,
  BatfishPageCacheOptions,
  BatfishPerformanceContract,
  BatfishRenderContract,
  BatfishStylesheetsContract,
  BatfishWebpackContract,
  BatfishWorkspaceContract
} from '@israyyo/batfish-types';
import now from '../../shared/time/now';
import appendTaskTime from '../../shared/time/append-task-time';
import { buildClientBundle, restoreClientBundle } from './build-client';
import { compileStaticBundle, compileStylesheets } from './build-compilation';
import { collectCompilerDependencies } from './build-incremental';
import type { BatfishBuildProgressTracker } from './build-progress';
import {
  createRenderPreparation,
  type BatfishRenderPreparationResult
} from './build-render';

export interface BatfishBuildCompilationStagesInput {
  configService: BatfishConfigServiceContract;
  workspace: BatfishWorkspaceContract;
  webpack: BatfishWebpackContract;
  stylesheets: BatfishStylesheetsContract;
  assets: BatfishAssetsContract;
  html: BatfishHtmlContract;
  buildCache: BatfishBuildCacheContract;
  render: BatfishRenderContract;
  performance: BatfishPerformanceContract;
  progress: BatfishBuildProgressTracker;
  dependencyPaths: Set<string>;
  deferStaticCompilation: boolean;
  reusableClientCacheKey?: string;
  shouldInlineCss: boolean;
  emitNotification(message: string): void;
}

export interface BatfishBuildCompilationStagesResult {
  renderPreparation: BatfishRenderPreparationResult;
  pageCacheOptions?: BatfishPageCacheOptions;
  cssFilename?: string;
  clientCacheKey?: string;
}

/**
 * Run the compilation stage group after incremental state inspection:
 * clear output, compile client/static/CSS bundles and copy assets, register
 * compiled assets, plan page caches, and decide whether deferred static
 * compilation still needs to run.
 */
export async function runBuildCompilationStages(
  input: BatfishBuildCompilationStagesInput
): Promise<BatfishBuildCompilationStagesResult> {
  const {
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
  } = input;
  const batfishConfig = configService.config;
  const stylesheetsIsEmpty = configService.stylesheetsIsEmpty;
  const outputDirectory = configService.outputDirectory;
  const assetsDirectory = configService.assetsDirectory;
  const tailoredBatfishConfig = configService.assetsConfig;
  const progressWeights = progress.weights;
  const completeProgress = progress.complete;
  const logTask = progress.logTask;

  let preloadScheduled = false;
  const scheduleStageModulePreload = () => {
    if (preloadScheduled) return;
    preloadScheduled = true;
    // Rspack compiles on native threads, so loading modules needed after
    // bundling in a setImmediate callback overlaps with that work instead
    // of delaying the first compiler run. Incremental builds may reuse the
    // cached HTML without touching either module, so don't load them
    // unless they are guaranteed to be needed.
    if (!batfishConfig.incremental) {
      html.preloadBuild();
      if (shouldInlineCss) {
        html.preloadInlineCss();
      }
    }
  };

  let clientChunkHashes: Record<string, string> = {};
  let clientCacheKey: string | undefined;

  const buildClient = async () => {
    emitNotification('Bundling files for the browser ...');
    const result = await buildClientBundle({
      config: batfishConfig,
      compileConfig: tailoredBatfishConfig,
      outputDirectory,
      assetsDirectory,
      webpack,
      buildCache,
      performance,
      scheduleStageModulePreload,
      onCompiled(stats, chunkHashes) {
        clientChunkHashes = chunkHashes;
        collectCompilerDependencies(stats, dependencyPaths);
        emitNotification(
          appendTaskTime(
            'Finished bundling files for the browser',
            stats.startTime,
            stats.endTime
          )
        );
      }
    });
    if (result.cacheKey) clientCacheKey = result.cacheKey;
  };

  const buildOrReuseClient = async () => {
    if (reusableClientCacheKey) {
      const startTime = now();
      const restored = await restoreClientBundle({
        config: batfishConfig,
        cacheKey: reusableClientCacheKey,
        assetsDirectory,
        buildCache,
        performance
      });
      if (restored.restored) {
        clientChunkHashes = restored.chunkHashes;
        clientCacheKey = restored.cacheKey;
        emitNotification(
          appendTaskTime('Reused cached browser bundle', startTime)
        );
        return;
      }
    }
    return buildClient();
  };

  const buildStatic = async () => {
    emitNotification('Processing files for static HTML ...');
    const stats = await compileStaticBundle({
      compileConfig: tailoredBatfishConfig,
      webpack,
      performance
    });
    collectCompilerDependencies(stats, dependencyPaths);
    emitNotification(
      appendTaskTime(
        'Finished processing files for static HTML',
        stats.startTime,
        stats.endTime
      )
    );
  };

  let cssFilename: string | undefined;
  const buildCss = async () => {
    cssFilename = await compileStylesheets({
      config: batfishConfig,
      assetsDirectory,
      stylesheets,
      performance
    });
  };

  const setupLabel = stylesheetsIsEmpty
    ? 'Bundling assets and copying files ...'
    : 'Bundling assets and compiling CSS ...';

  await performance.measureStage('clear-output', () =>
    workspace.clearOutput(batfishConfig)
  );
  progress.complete(progressWeights.prepare, setupLabel);
  const trackSetup = (weight: number, task: () => Promise<any>) => {
    return task().then((result: any) => {
      completeProgress(weight, setupLabel);
      return result;
    });
  };
  const tasks: Promise<any>[] = [
    trackSetup(progressWeights.client, buildOrReuseClient),
    ...(deferStaticCompilation
      ? []
      : [trackSetup(progressWeights.static, buildStatic)]),
    trackSetup(progressWeights.copy, () => {
      return logTask('copying non-page files', () => {
        return performance.measureStage('copy-assets', () => {
          return assets.copy(batfishConfig);
        });
      });
    })
  ];
  if (!stylesheetsIsEmpty) {
    tasks.unshift(
      trackSetup(progressWeights.css, () => {
        return logTask('compiling css', buildCss);
      })
    );
  }
  await Promise.all(tasks);
  await performance.measureStage('register-assets', () => {
    assets.registerCompiledAssets({
      outputDirectory,
      assetsDirectory,
      cssFilename
    });
  });

  let pageCacheOptions: BatfishPageCacheOptions | undefined;
  let routeManifestEntries: any[] | undefined;
  let pageCacheComplete = false;
  let templateCacheComplete = false;
  if (batfishConfig.incremental) {
    const plan = await performance.measureStage('plan-page-cache', () =>
      render.planPageCache({
        config: batfishConfig,
        cssFilename,
        clientChunkHashes,
        assetsDirectory,
        shouldInlineCss,
        deferStaticCompilation
      })
    );
    pageCacheOptions = plan.pageCache;
    routeManifestEntries = plan.routes;
    pageCacheComplete = plan.pageCacheComplete;
    templateCacheComplete = plan.templateCacheComplete;
  }
  const renderPreparation = createRenderPreparation({
    pageCacheOptions,
    routeManifestEntries,
    pageCacheComplete,
    templateCacheComplete,
    shouldInlineCss,
    deferStaticCompilation
  });
  const skippedStaticCompilation = renderPreparation.skippedStaticCompilation;
  if (deferStaticCompilation) {
    if (skippedStaticCompilation) {
      performance.recordStage({
        name: 'compile-static',
        durationMs: 0,
        status: 'skipped',
        metadata: { reason: 'all-pages-cached' }
      });
      completeProgress(progressWeights.static, setupLabel);
      emitNotification(
        'Skipped compiling static HTML; all pages reused from cache.'
      );
    } else {
      await trackSetup(progressWeights.static, buildStatic);
    }
  }

  return {
    renderPreparation,
    ...(pageCacheOptions ? { pageCacheOptions } : {}),
    ...(cssFilename !== undefined ? { cssFilename } : {}),
    ...(clientCacheKey ? { clientCacheKey } : {})
  };
}
