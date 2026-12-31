import type {
  BatfishBuildOrchestratorContract,
  BatfishCompilerStats,
  BatfishProgress
} from '@israyyo/batfish-types';

import { Service } from 'cordis';
import type { Context } from 'cordis';
import fs from 'fs';
import path from 'path';
import appendTaskTime from '../../shared/time/append-task-time';
import { capitalize } from '../../shared/utils/helpers';
import now from '../../shared/time/now';
import getChunkHashes from '../../shared/utils/get-chunk-hashes';
const loadHtmlCache = () => import('../../build/cache/html-cache');
const loadBuildState = () => import('../../build/cache/build-state');
const loadClientArtifactCache = () =>
  import('../../build/cache/client-artifact-cache');

function toOutputRelativePath(
  outputDirectory: string,
  filePath: string
): string {
  return path
    .relative(outputDirectory, path.resolve(outputDirectory, filePath))
    .replace(/\\/g, '/');
}

function collectCompilerDependencies(
  stats: BatfishCompilerStats,
  target: Set<string>
): void {
  try {
    const compilation: any = (stats as any).compilation;
    if (!compilation) return;
    const keys = [
      'fileDependencies',
      'buildDependencies',
      'contextDependencies'
    ];
    keys.forEach((key) => {
      const dependencies = compilation[key];
      if (
        !dependencies ||
        typeof dependencies[Symbol.iterator] !== 'function'
      ) {
        return;
      }
      for (const dependency of dependencies) {
        if (typeof dependency === 'string' && dependency) {
          target.add(dependency);
        }
      }
    });
  } catch (error) {
    // Dependency snapshots are only used by the opt-in no-change fast path.
  }
}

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
    'batfishOutput',
    'batfishAssetRegistry'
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

function registerAssetDirectory(
  ctx: Context,
  outputDirectory: string,
  assetsDirectory: string,
  cssFilename?: string
): void {
  const files: string[] = [];
  const visit = (directory: string, relativeDirectory: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(directory, { withFileTypes: true });
    } catch (error) {
      return;
    }
    for (const entry of entries) {
      const relativePath = relativeDirectory
        ? `${relativeDirectory}/${entry.name}`
        : entry.name;
      if (entry.isDirectory()) {
        visit(path.join(directory, entry.name), relativePath);
      } else if (entry.isFile()) {
        files.push(relativePath);
      }
    }
  };
  visit(assetsDirectory, '');
  files.sort();
  const cssRelative = cssFilename
    ? toOutputRelativePath(outputDirectory, cssFilename)
    : undefined;
  for (const relativePath of files) {
    const outputRelative = toOutputRelativePath(
      outputDirectory,
      path.join(assetsDirectory, relativePath)
    );
    const isStylesheet = cssRelative === outputRelative;
    ctx.batfishAssetRegistry.register({
      kind: isStylesheet ? 'stylesheet' : 'client',
      source: isStylesheet ? 'batfishStylesheets' : 'batfishWebpack',
      path: outputRelative
    });
  }
}

async function runBuildOrchestration(ctx: Context): Promise<void> {
  const configService = ctx.batfishConfig;
  const batfishConfig = configService.config;
  const reporter = ctx.batfishReporter;
  const emitNotification = (message: string) => reporter.notify(message);
  const emitProgress = (update: BatfishProgress) => reporter.progress(update);
  const emitError = (error: unknown) => reporter.error(error);

  try {
    ctx.emit('batfish/build/before', batfishConfig);

    const stylesheetsIsEmpty = configService.stylesheetsIsEmpty;
    const shouldInlineCss = configService.shouldInlineCss;
    const shouldGenerateSitemap = configService.shouldGenerateSitemap;
    const progressWeights = {
      prepare: 3,
      client: 27,
      static: 18,
      css: stylesheetsIsEmpty ? 0 : 12,
      copy: 6,
      html: 17,
      inlineCss: shouldInlineCss ? 8 : 0,
      sitemap: shouldGenerateSitemap ? 5 : 0,
      cleanup: 4
    };
    const totalProgressWeight =
      progressWeights.prepare +
      progressWeights.client +
      progressWeights.static +
      progressWeights.css +
      progressWeights.copy +
      progressWeights.html +
      progressWeights.inlineCss +
      progressWeights.sitemap +
      progressWeights.cleanup;
    let completedProgressWeight = 0;
    const reportProgress = (label: string, done = false) => {
      const percent = done
        ? 100
        : Math.min(
            99,
            Math.round((completedProgressWeight / totalProgressWeight) * 100)
          );
      emitProgress({ percent, label, done });
    };
    const completeProgress = (weight: number, label: string) => {
      completedProgressWeight += weight;
      reportProgress(label);
    };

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
      return ctx.batfishWebpack
        .createClientConfig(tailoredBatfishConfig)
        .then((config: any) => {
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
            const clientArtifactCache = await loadClientArtifactCache();
            const savedKey = await clientArtifactCache.saveClientArtifacts({
              batfishConfig,
              assetsDirectory,
              stats,
              chunkHashes: clientChunkHashes
            });
            if (savedKey) clientCacheKey = savedKey;
          }
        });
    };

    const buildOrReuseClient = async () => {
      if (reusableClientCacheKey) {
        const startTime = now();
        try {
          const clientArtifactCache = await loadClientArtifactCache();
          const restored = await clientArtifactCache.restoreClientArtifacts({
            batfishConfig,
            key: reusableClientCacheKey,
            assetsDirectory
          });
          if (restored) {
            clientChunkHashes = restored.chunkHashes;
            clientCacheKey = reusableClientCacheKey;
            emitNotification(
              appendTaskTime('Reused cached browser bundle', startTime)
            );
            return;
          }
        } catch (error) {
          // Fall back to compiling the client bundle below.
        }
      }
      return buildClient();
    };

    const buildStatic = () => {
      emitNotification('Processing files for static HTML ...');
      return ctx.batfishWebpack
        .createStaticConfig(tailoredBatfishConfig)
        .then((config: any) => ctx.batfishWebpack.compile(config))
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

    const inlineCssInHtml = (onlyFiles?: string[]) => {
      if (!cssFilename) {
        return Promise.resolve();
      }
      const inlineOptions: any = {
        verbose: batfishConfig.verbose,
        minified: batfishConfig.production,
        onNotification: emitNotification
      };
      if (onlyFiles) inlineOptions.onlyFiles = onlyFiles;
      return ctx.batfishHtml.inlineCss(
        outputDirectory,
        cssFilename,
        inlineOptions
      );
    };

    const logTask = (description: any, task: () => Promise<any>) => {
      emitNotification(`${capitalize(description)} ...`);
      const startTime = now();
      return task().then(() => {
        emitNotification(appendTaskTime(`Finished ${description}`, startTime));
      });
    };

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
      const buildState = await loadBuildState();
      const savedState = await buildState.loadBuildState(batfishConfig);
      if (savedState) {
        // Keep compiler dependencies from the previous full build when the
        // static bundle is skipped below, so the no-change fast path still
        // notices changes to static-only inputs.
        savedState.dependencies.forEach((dependency) => {
          dependencyPaths.add(dependency.path);
        });
        const stateCheck = await buildState.checkBuildState(savedState, {
          batfishConfig,
          projectDirectory: configService.projectDirectory,
          rawConfig: configService.rawConfig
        });
        if (stateCheck.upToDate) {
          completedProgressWeight = totalProgressWeight;
          ctx.emit('batfish/build/after', batfishConfig);
          emitNotification('Reused cached static HTML.');
          reportProgress('Build complete', true);
          emitNotification(appendTaskTime('Finished build', buildStartTime));
          reporter.done();
          return;
        }
        deferStaticCompilation = stateCheck.canDeferStatic;
        if (
          stateCheck.canReuseClient &&
          stateCheck.clientCacheKey &&
          !batfishConfig.webpackStats
        ) {
          reusableClientCacheKey = stateCheck.clientCacheKey;
        }
      }
    }
    await ctx.batfishWorkspace.clearOutput(batfishConfig);
    completedProgressWeight += progressWeights.prepare;
    reportProgress(setupLabel);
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
          return ctx.batfishAssets.copy(batfishConfig);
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
    registerAssetDirectory(ctx, outputDirectory, assetsDirectory, cssFilename);

    let pageCacheOptions:
      | {
          cacheDirectory: string;
          routeKeys: Record<string, string>;
          templateCacheDirectory?: string;
          templateRouteKeys?: Record<string, string>;
          inlineCssTemplate?: boolean;
        }
      | undefined;
    let routeManifestEntries: any[] | undefined;
    let pageCacheComplete = false;
    let templateCacheComplete = false;
    if (batfishConfig.incremental) {
      let assets: any;
      try {
        assets = JSON.parse(
          await fs.promises.readFile(assetsDirectory + '/assets.json', 'utf8')
        );
      } catch (error) {
        assets = undefined;
      }
      const htmlCache = await loadHtmlCache();
      const routes = await htmlCache.readRouteManifest(batfishConfig);
      routeManifestEntries = routes;
      const cssUrlPlaceholder = htmlCache.shouldUsePageCacheCssUrlPlaceholder(
        batfishConfig,
        cssFilename
      );
      const routeKeys = htmlCache.computePageCacheKeys(batfishConfig, {
        clientChunkHashes,
        assets,
        cssFilename,
        cssUrlPlaceholder,
        routes
      });
      if (Object.keys(routeKeys).length > 0) {
        const cacheDirectory = htmlCache.getPageCacheDirectory(batfishConfig);
        pageCacheOptions = { cacheDirectory, routeKeys };
        if (shouldInlineCss) {
          const templateCacheDirectory =
            htmlCache.getPageTemplateCacheDirectory(batfishConfig);
          const templateRouteKeys = htmlCache.computePageCacheKeys(
            batfishConfig,
            {
              clientChunkHashes,
              assets,
              cssFilename,
              cssUrlPlaceholder: true,
              routes
            }
          );
          if (Object.keys(templateRouteKeys).length > 0) {
            pageCacheOptions.templateCacheDirectory = templateCacheDirectory;
            pageCacheOptions.templateRouteKeys = templateRouteKeys;
            pageCacheOptions.inlineCssTemplate = true;
            if (deferStaticCompilation) {
              templateCacheComplete = await htmlCache.isPageCacheComplete(
                templateCacheDirectory,
                templateRouteKeys,
                routes
              );
            }
            await htmlCache.prunePageCache(
              templateCacheDirectory,
              templateRouteKeys
            );
          }
        }
        if (deferStaticCompilation) {
          pageCacheComplete = await htmlCache.isPageCacheComplete(
            cacheDirectory,
            routeKeys,
            routes
          );
        }
        await htmlCache.prunePageCache(cacheDirectory, routeKeys);
      }
    }
    let skippedStaticCompilation = false;
    let restoreTemplateCache = false;
    if (deferStaticCompilation) {
      if (pageCacheOptions && pageCacheComplete) {
        skippedStaticCompilation = true;
        completeProgress(progressWeights.static, setupLabel);
        emitNotification(
          'Skipped compiling static HTML; all pages reused from cache.'
        );
      } else if (pageCacheOptions?.inlineCssTemplate && templateCacheComplete) {
        skippedStaticCompilation = true;
        restoreTemplateCache = true;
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
      const buildOptions: any = {};
      if (pageCacheOptions) {
        buildOptions.pageCache = pageCacheOptions;
        if (restoreTemplateCache) {
          buildOptions.restoreTemplatePagesOnly = true;
          if (shouldInlineCss) buildOptions.inlineTemplatePages = true;
          buildOptions.routes = routeManifestEntries || [];
        } else if (skippedStaticCompilation) {
          buildOptions.restoreCachedPagesOnly = true;
          buildOptions.routes = routeManifestEntries || [];
        }
      }
      const buildPromise: Promise<any> = pageCacheOptions
        ? (
            ctx.batfishHtml.build as (
              config: any,
              cssFilename?: string,
              options?: any
            ) => Promise<any>
          )(batfishConfig, cssFilename, buildOptions)
        : ctx.batfishHtml.build(batfishConfig, cssFilename);
      return buildPromise.then((result: any) => {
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

    if (renderedPages) {
      for (const page of renderedPages) {
        ctx.batfishAssetRegistry.register({
          kind: 'html',
          source: 'batfishHtml',
          path: toOutputRelativePath(outputDirectory, page.filePath),
          route: page.routePath
        });
      }
    }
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
    if (shouldInlineCss && hasRenderedPages && !templateInlineCssApplied) {
      reportProgress('Inlining CSS in static HTML ...');
      await logTask('inlining CSS in static HTML', () => {
        return inlineCssInHtml(renderedFiles);
      }).then(() => {
        completeProgress(
          progressWeights.inlineCss,
          'Inlining CSS in static HTML ...'
        );
      });
    } else if (!hasRenderedPages || templateInlineCssApplied) {
      completeProgress(
        progressWeights.inlineCss,
        'Inlining CSS in static HTML ...'
      );
    }

    if (
      pageCacheOptions &&
      renderedFiles &&
      renderedManifestJs !== undefined &&
      !templateInlineCssApplied
    ) {
      const htmlCache = await loadHtmlCache();
      await htmlCache.finalizeRenderedHtml({
        cacheDirectory: pageCacheOptions.cacheDirectory,
        entries: renderedPages,
        renderedFiles,
        manifestJs: renderedManifestJs,
        cssUrl: renderedCssUrl,
        cssUrlPlaceholder: renderedCssUrlPlaceholder
      });
    }

    if (shouldGenerateSitemap) {
      reportProgress('Building sitemap ...');
      await logTask('building sitemap', () => {
        return ctx.batfishOutput.generateSitemap(batfishConfig);
      }).then(() => {
        ctx.batfishAssetRegistry.register({
          kind: 'sitemap',
          source: 'batfishOutput',
          path: 'sitemap.xml'
        });
        completeProgress(progressWeights.sitemap, 'Building sitemap ...');
      });
    }

    reportProgress('Cleaning up temporary files ...');
    await logTask('cleaning up temporary files', () => {
      return ctx.batfishOutput.cleanUpTempFiles(batfishConfig);
    }).then(() => {
      completeProgress(
        progressWeights.cleanup,
        'Cleaning up temporary files ...'
      );
    });

    if (batfishConfig.incremental) {
      const buildState = await loadBuildState();
      await buildState.saveBuildState({
        batfishConfig,
        projectDirectory: configService.projectDirectory,
        rawConfig: configService.rawConfig,
        dependencyPaths,
        ...(clientCacheKey ? { clientCacheKey } : {})
      });
    }

    completedProgressWeight = totalProgressWeight;
    ctx.emit('batfish/build/after', batfishConfig);
    reportProgress('Build complete', true);
    emitNotification(appendTaskTime('Finished build', buildStartTime));
    reporter.done();
  } catch (error) {
    emitError(error);
  }
}
