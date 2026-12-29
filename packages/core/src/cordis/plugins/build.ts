'use strict';
import type {
  BatfishCompilerStats,
  BatfishProgress
} from '@israyyo/batfish-types';

import type { Context } from 'cordis';
import fs from 'fs';
import appendTaskTime from '../../shared/append-task-time';
import { capitalize } from '../../shared/helpers';
import now from '../../shared/now';
const loadHtmlCache = () => import('../../build/html-cache');

function getStatsHash(stats: BatfishCompilerStats): string {
  if (stats.hash) return stats.hash;
  try {
    return stats.toJson({ all: false, hash: true }).hash || '';
  } catch {
    return '';
  }
}

const buildPlugin = {
  name: 'batfish-build',
  inject: [
    'batfishConfig',
    'batfishReporter',
    'batfishWorkspace',
    'batfishWebpack',
    'batfishStylesheets',
    'batfishAssets',
    'batfishHtml'
  ],
  async apply(ctx: Context): Promise<void> {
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

      let clientHash = '';
      let staticHash = '';

      const buildClient = () => {
        emitNotification('Bundling files for the browser ...');
        return ctx.batfishWebpack
          .createClientConfig(tailoredBatfishConfig)
          .then((config: any) => {
            scheduleStageModulePreload();
            return ctx.batfishWebpack.compile(config);
          })
          .then((stats: BatfishCompilerStats) => {
            clientHash = getStatsHash(stats);
            emitNotification(
              appendTaskTime(
                'Finished bundling files for the browser',
                stats.startTime,
                stats.endTime
              )
            );
            if (tailoredBatfishConfig.webpackStats) {
              return ctx.batfishWebpack.writeStats(outputDirectory, stats);
            }
          });
      };

      const buildStatic = () => {
        emitNotification('Processing files for static HTML ...');
        return ctx.batfishWebpack
          .createStaticConfig(tailoredBatfishConfig)
          .then((config: any) => ctx.batfishWebpack.compile(config))
          .then((stats: BatfishCompilerStats) => {
            staticHash = getStatsHash(stats);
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

      const inlineCssInHtml = () => {
        if (!cssFilename) {
          return Promise.resolve();
        }
        return ctx.batfishHtml.inlineCss(outputDirectory, cssFilename, {
          verbose: batfishConfig.verbose,
          minified: batfishConfig.production,
          onNotification: emitNotification
        });
      };

      const logTask = (description: any, task: () => Promise<any>) => {
        emitNotification(`${capitalize(description)} ...`);
        const startTime = now();
        return task().then(() => {
          emitNotification(
            appendTaskTime(`Finished ${description}`, startTime)
          );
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
        trackSetup(progressWeights.client, buildClient),
        trackSetup(progressWeights.static, buildStatic),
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

      let htmlCacheKey: string | undefined;
      let htmlCacheHit = false;
      if (batfishConfig.incremental) {
        let assets: unknown;
        try {
          assets = JSON.parse(
            await fs.promises.readFile(assetsDirectory + '/assets.json', 'utf8')
          );
        } catch {
          assets = undefined;
        }
        const htmlCache = await loadHtmlCache();
        htmlCacheKey = htmlCache.computeHtmlCacheKey(batfishConfig, {
          clientHash,
          staticHash,
          assets,
          cssFilename
        });
        htmlCacheHit = await htmlCache.restoreHtmlCache(
          batfishConfig,
          htmlCacheKey
        );
      }

      if (htmlCacheHit) {
        emitNotification('Reused cached static HTML.');
        completeProgress(progressWeights.html, 'Writing static HTML ...');
        completeProgress(
          progressWeights.inlineCss,
          'Inlining CSS in static HTML ...'
        );
      } else {
        reportProgress('Writing static HTML ...');
        await logTask('writing static HTML', () => {
          return ctx.batfishHtml.build(batfishConfig, cssFilename);
        }).then(() => {
          completeProgress(progressWeights.html, 'Writing static HTML ...');
        });

        if (shouldInlineCss) {
          reportProgress('Inlining CSS in static HTML ...');
          await logTask('inlining CSS in static HTML', () => {
            return inlineCssInHtml();
          }).then(() => {
            completeProgress(
              progressWeights.inlineCss,
              'Inlining CSS in static HTML ...'
            );
          });
        }
        if (htmlCacheKey) {
          const htmlCache = await loadHtmlCache();
          await htmlCache.saveHtmlCache(batfishConfig, htmlCacheKey);
        }
      }

      if (shouldGenerateSitemap) {
        reportProgress('Building sitemap ...');
        await logTask('building sitemap', () => {
          return ctx.batfishHtml.generateSitemap(batfishConfig);
        }).then(() => {
          completeProgress(progressWeights.sitemap, 'Building sitemap ...');
        });
      }

      reportProgress('Cleaning up temporary files ...');
      await logTask('cleaning up temporary files', () => {
        return ctx.batfishWorkspace.cleanUpTempFiles(batfishConfig);
      }).then(() => {
        completeProgress(
          progressWeights.cleanup,
          'Cleaning up temporary files ...'
        );
      });

      completedProgressWeight = totalProgressWeight;
      ctx.emit('batfish/build/after', batfishConfig);
      reportProgress('Build complete', true);
      emitNotification(appendTaskTime('Finished build', buildStartTime));
      reporter.done();
    } catch (error) {
      emitError(error);
    }
  }
};

export default buildPlugin;
