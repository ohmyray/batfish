import type {
  BatfishBuildCacheContract,
  BatfishConfigServiceContract,
  BatfishEcoContract,
  BatfishOptimizeContract,
  BatfishOutputContract,
  BatfishPageCacheOptions,
  BatfishPerformanceContract,
  BatfishRenderContract
} from '@israyyo/batfish-types';
import type { BatfishBuildProgressTracker } from './build-progress';
import {
  createRenderOutcome,
  type BatfishRenderPreparationResult
} from './build-render';

export interface BatfishBuildOutputStagesInput {
  configService: BatfishConfigServiceContract;
  render: BatfishRenderContract;
  optimize: BatfishOptimizeContract;
  eco: BatfishEcoContract;
  output: BatfishOutputContract;
  buildCache: BatfishBuildCacheContract;
  performance: BatfishPerformanceContract;
  progress: BatfishBuildProgressTracker;
  renderPreparation: BatfishRenderPreparationResult;
  pageCacheOptions?: BatfishPageCacheOptions;
  cssFilename?: string;
  dependencyPaths: Iterable<string>;
  clientCacheKey?: string;
  shouldInlineCss: boolean;
  shouldGenerateSitemap: boolean;
  emitNotification(message: string): void;
}

/**
 * Run the post-compilation build stages in order: static HTML rendering,
 * optimization/CSS inlining, optional sitemap generation, temporary cleanup,
 * and incremental build state persistence. Progress labels and performance
 * stages are recorded explicitly so observers see the same boundaries as the
 * legacy orchestrator.
 */
export async function runBuildOutputStages(
  input: BatfishBuildOutputStagesInput
): Promise<void> {
  const {
    configService,
    render,
    optimize,
    eco,
    output,
    buildCache,
    performance,
    progress,
    renderPreparation,
    pageCacheOptions,
    cssFilename,
    dependencyPaths,
    clientCacheKey,
    shouldInlineCss,
    shouldGenerateSitemap,
    emitNotification
  } = input;
  const batfishConfig = configService.config;
  const progressWeights = progress.weights;
  const reportProgress = progress.report;
  const completeProgress = progress.complete;
  const logTask = progress.logTask;

  reportProgress('Writing static HTML ...');
  const renderResult = await logTask('writing static HTML', () => {
    return performance.measureStage('render-html', () =>
      renderPreparation.buildOptions
        ? render.render(
            batfishConfig,
            cssFilename,
            renderPreparation.buildOptions
          )
        : render.render(batfishConfig, cssFilename)
    );
  });
  completeProgress(progressWeights.html, 'Writing static HTML ...');

  const renderOutcome = createRenderOutcome({
    result: renderResult,
    hasPageCache: Boolean(pageCacheOptions),
    shouldInlineCss
  });
  const {
    renderedFiles,
    renderedPages,
    manifestJs,
    cssUrl,
    cssUrlPlaceholder,
    templateInlineCssApplied,
    reusedPagesMessage,
    hasRenderedPages,
    willInlineCss
  } = renderOutcome;
  if (reusedPagesMessage) {
    emitNotification(reusedPagesMessage);
  }

  if (willInlineCss) {
    reportProgress('Inlining CSS in static HTML ...');
  }
  await performance.measureStage('optimize-html', () =>
    optimize.optimize({
      config: batfishConfig,
      cssFilename,
      renderedFiles,
      renderedPages,
      manifestJs,
      cssUrl,
      cssUrlPlaceholder,
      templateInlineCssApplied,
      pageCacheDirectory: pageCacheOptions?.cacheDirectory,
      shouldInlineCss
    })
  );
  if (willInlineCss) {
    completeProgress(
      progressWeights.inlineCss,
      'Inlining CSS in static HTML ...'
    );
  } else if (!hasRenderedPages || templateInlineCssApplied) {
    completeProgress(
      progressWeights.inlineCss,
      'Inlining CSS in static HTML ...'
    );
  }

  if (shouldGenerateSitemap) {
    reportProgress('Building sitemap ...');
    await logTask('building sitemap', () => {
      return performance.measureStage('generate-sitemap', () => {
        return eco.generateSitemap(batfishConfig);
      });
    }).then(() => {
      completeProgress(progressWeights.sitemap, 'Building sitemap ...');
    });
  }

  reportProgress('Cleaning up temporary files ...');
  await logTask('cleaning up temporary files', () => {
    return performance.measureStage('cleanup-temp', () => {
      return output.cleanUpTempFiles(batfishConfig);
    });
  }).then(() => {
    completeProgress(
      progressWeights.cleanup,
      'Cleaning up temporary files ...'
    );
  });

  if (batfishConfig.incremental) {
    await performance.measureStage('save-build-state', () =>
      buildCache.saveBuildState({
        config: batfishConfig,
        projectDirectory: configService.projectDirectory,
        rawConfig: configService.rawConfig,
        dependencyPaths,
        ...(clientCacheKey ? { clientCacheKey } : {})
      })
    );
  }
}
