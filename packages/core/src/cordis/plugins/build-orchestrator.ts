import type {
  BatfishBuildOrchestratorContract,
  BatfishCompilerStats,
  BatfishPageCacheOptions
} from '@israyyo/batfish-types';

import { Service } from 'cordis';
import type { Context } from 'cordis';
import appendTaskTime from '../../shared/time/append-task-time';
import now from '../../shared/time/now';
import getChunkHashes from '../../shared/utils/get-chunk-hashes';
import {
  collectCompilerDependencies,
  createIncrementalBuildPlan
} from '../helpers/build-incremental';
import { createBuildProgressTracker } from '../helpers/build-progress';
import { createRenderPreparation } from '../helpers/build-render';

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
    const progressWeights = progress.weights;
    const reportProgress = progress.report;
    const completeProgress = progress.complete;
    const logTask = progress.logTask;

    const outputDirectory = configService.outputDirectory;
    const assetsDirectory = configService.assetsDirectory;
    const tailoredBatfishConfig = configService.assetsConfig;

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
        ctx.batfishHtml.preloadBuild();
        if (shouldInlineCss) {
          ctx.batfishHtml.preloadInlineCss();
        }
      }
    };

    let clientChunkHashes: Record<string, string> = {};
    const dependencyPaths = new Set<string>();

    // When only stylesheets changed, the incremental build state lets us
    // restore the previous client bundle instead of invoking Rspack again.
    let reusableClientCacheKey: string | undefined;
    let clientCacheKey: string | undefined;

    const buildClient = () => {
      emitNotification('Bundling files for the browser ...');
      return performance
        .measureStage('bundle-client', async () => {
          const config = await ctx.batfishWebpack.createClientConfig(
            tailoredBatfishConfig
          );
          scheduleStageModulePreload();
          return ctx.batfishWebpack.compile(config);
        })
        .then(async (stats: BatfishCompilerStats) => {
          clientChunkHashes = getChunkHashes(stats);
          collectCompilerDependencies(stats, dependencyPaths);
          emitNotification(
            appendTaskTime(
              'Finished bundling files for the browser',
              stats.startTime,
              stats.endTime
            )
          );
          if (tailoredBatfishConfig.webpackStats) {
            await ctx.batfishWebpack.writeStats(outputDirectory, stats);
          }
          if (batfishConfig.incremental) {
            const savedKey = await performance.measureStage(
              'save-client-cache',
              () =>
                ctx.batfishBuildCache.saveClientArtifacts({
                  config: batfishConfig,
                  assetsDirectory,
                  stats,
                  chunkHashes: clientChunkHashes
                })
            );
            if (savedKey) clientCacheKey = savedKey;
          }
        });
    };

    const buildOrReuseClient = async () => {
      if (reusableClientCacheKey) {
        const startTime = now();
        const stage = performance.startStage('restore-client-cache');
        try {
          const restored = await ctx.batfishBuildCache.restoreClientArtifacts({
            config: batfishConfig,
            key: reusableClientCacheKey,
            assetsDirectory
          });
          if (restored) {
            clientChunkHashes = restored.chunkHashes;
            clientCacheKey = reusableClientCacheKey;
            stage.end('cached');
            emitNotification(
              appendTaskTime('Reused cached browser bundle', startTime)
            );
            return;
          }
          stage.end('skipped', { restored: false });
        } catch (error) {
          stage.end('failed');
          // Fall back to compiling the client bundle below.
        }
      }
      return buildClient();
    };

    const buildStatic = () => {
      emitNotification('Processing files for static HTML ...');
      return performance
        .measureStage('compile-static', async () => {
          const config = await ctx.batfishWebpack.createStaticConfig(
            tailoredBatfishConfig
          );
          return ctx.batfishWebpack.compile(config);
        })
        .then((stats: BatfishCompilerStats) => {
          collectCompilerDependencies(stats, dependencyPaths);
          emitNotification(
            appendTaskTime(
              'Finished processing files for static HTML',
              stats.startTime,
              stats.endTime
            )
          );
        });
    };

    let cssFilename: string | undefined;

    const buildCss = () => {
      return ctx.batfishStylesheets
        .compile(batfishConfig, assetsDirectory)
        .then((filename: string | undefined) => {
          cssFilename = filename;
        });
    };

    const buildStartTime = now();
    setImmediate(() => {
      emitNotification('Starting build ...');
      reportProgress('Starting build ...');
    });

    const setupLabel = stylesheetsIsEmpty
      ? 'Bundling assets and copying files ...'
      : 'Bundling assets and compiling CSS ...';

    let deferStaticCompilation = false;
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
    await performance.measureStage('clear-output', () =>
      ctx.batfishWorkspace.clearOutput(batfishConfig)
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
            return ctx.batfishAssets.copy(batfishConfig);
          });
        });
      })
    ];
    if (!stylesheetsIsEmpty) {
      tasks.unshift(
        trackSetup(progressWeights.css, () => {
          return logTask('compiling css', () => {
            return performance.measureStage('css-compile', buildCss);
          });
        })
      );
    }
    await Promise.all(tasks);
    await performance.measureStage('register-assets', () => {
      ctx.batfishAssets.registerCompiledAssets({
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
        ctx.batfishRender.planPageCache({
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

    let renderedFiles: string[] | undefined;
    let renderedPages:
      | Array<{ routePath: string; cacheKey?: string; filePath: string }>
      | undefined;
    let renderedManifestJs: string | undefined;
    let renderedCssUrl: string | undefined;
    let renderedCssUrlPlaceholder = false;
    let templateInlineCssApplied = false;
    let reusedPageCount = 0;
    let totalPageCount = 0;

    reportProgress('Writing static HTML ...');
    await logTask('writing static HTML', () => {
      return performance.measureStage('render-html', async () => {
        const result = renderPreparation.buildOptions
          ? await ctx.batfishRender.render(
              batfishConfig,
              cssFilename,
              renderPreparation.buildOptions
            )
          : await ctx.batfishRender.render(batfishConfig, cssFilename);
        if (result && typeof result === 'object') {
          totalPageCount =
            typeof result.totalPages === 'number' ? result.totalPages : 0;
          if (Array.isArray(result.renderedFiles)) {
            renderedFiles = result.renderedFiles;
          }
          if (Array.isArray(result.renderedPages)) {
            renderedPages = result.renderedPages;
          }
          if (pageCacheOptions) {
            renderedManifestJs = result.manifestJs;
            renderedCssUrl =
              typeof result.cssUrl === 'string' ? result.cssUrl : undefined;
            renderedCssUrlPlaceholder = Boolean(result.cssUrlPlaceholder);
            templateInlineCssApplied = Boolean(result.inlineCssApplied);
          }
        }
      });
    }).then(() => {
      completeProgress(progressWeights.html, 'Writing static HTML ...');
    });

    if (totalPageCount > 0 && renderedFiles) {
      reusedPageCount = Math.max(0, totalPageCount - renderedFiles.length);
    }

    if (totalPageCount > 0 && renderedFiles && renderedFiles.length === 0) {
      emitNotification('Reused cached static HTML.');
    } else if (reusedPageCount > 0) {
      emitNotification(
        `Reused ${reusedPageCount} cached HTML page${
          reusedPageCount === 1 ? '' : 's'
        }.`
      );
    }

    const hasRenderedPages = !renderedFiles || renderedFiles.length > 0;
    const willInlineCss =
      shouldInlineCss && hasRenderedPages && !templateInlineCssApplied;
    if (willInlineCss) {
      reportProgress('Inlining CSS in static HTML ...');
    }
    await performance.measureStage('optimize-html', () =>
      ctx.batfishOptimize.optimize({
        config: batfishConfig,
        cssFilename,
        renderedFiles,
        renderedPages,
        manifestJs: renderedManifestJs,
        cssUrl: renderedCssUrl,
        cssUrlPlaceholder: renderedCssUrlPlaceholder,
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
          return ctx.batfishEco.generateSitemap(batfishConfig);
        });
      }).then(() => {
        completeProgress(progressWeights.sitemap, 'Building sitemap ...');
      });
    }

    reportProgress('Cleaning up temporary files ...');
    await logTask('cleaning up temporary files', () => {
      return performance.measureStage('cleanup-temp', () => {
        return ctx.batfishOutput.cleanUpTempFiles(batfishConfig);
      });
    }).then(() => {
      completeProgress(
        progressWeights.cleanup,
        'Cleaning up temporary files ...'
      );
    });

    if (batfishConfig.incremental) {
      await performance.measureStage('save-build-state', () =>
        ctx.batfishBuildCache.saveBuildState({
          config: batfishConfig,
          projectDirectory: configService.projectDirectory,
          rawConfig: configService.rawConfig,
          dependencyPaths,
          ...(clientCacheKey ? { clientCacheKey } : {})
        })
      );
    }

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
