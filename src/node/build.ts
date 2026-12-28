'use strict';

import path from 'path';
import EventEmitter from 'events';
import createWebpackConfigClient from './create-webpack-config-client';
import createWebpackConfigStatic from './create-webpack-config-static';
import validateConfig from './validate-config';
import appendTaskTime from './append-task-time';
import compileStylesheets from './compile-stylesheets';
import generateSitemap from './generate-sitemap';
import cleanUpTempFiles from './clean-up-temp-files';
import constants from './constants';
import { capitalize, isEmpty } from './utils';
import maybeClearOutputDirectory from './maybe-clear-output-directory';
import nonPageFiles from './non-page-files';
import writeWebpackStats from './write-webpack-stats';
import webpackCompilePromise from './webpack-compile-promise';
import now from './now';

let inlineCssPromise: Promise<any> | undefined;
let buildHtmlPromise: Promise<any> | undefined;

function loadDefaultModule(
  cached: Promise<any> | undefined,
  loader: () => Promise<any>
): Promise<any> {
  if (cached) return cached;
  return loader().then((module) => module.default || module);
}

function loadInlineCss() {
  inlineCssPromise = loadDefaultModule(
    inlineCssPromise,
    () => import('./inline-css')
  );
  return inlineCssPromise;
}

function loadBuildHtml() {
  buildHtmlPromise = loadDefaultModule(
    buildHtmlPromise,
    () => import('./build-html')
  );
  return buildHtmlPromise;
}

function build(rawConfig: any, projectDirectory: string) {
  // Default production to true when building.
  rawConfig = Object.assign({ production: true }, rawConfig);
  const emitter = new EventEmitter();
  const emitError = (error: any) => {
    emitter.emit(constants.EVENT_ERROR, error);
  };
  const emitNotification = (message: string) => {
    emitter.emit(constants.EVENT_NOTIFICATION, message);
  };
  const emitProgress = (update: BatfishProgress) => {
    emitter.emit(constants.EVENT_PROGRESS, update);
  };

  let batfishConfig;
  try {
    batfishConfig = validateConfig(rawConfig, projectDirectory);
  } catch (configValidationError) {
    // setImmediate allows us to return the emitter before emitting the error.
    setImmediate(() => {
      emitError(configValidationError);
    });
    return emitter;
  }

  const stylesheetsIsEmpty = isEmpty(batfishConfig.stylesheets);
  const shouldInlineCss =
    batfishConfig.production &&
    Boolean(batfishConfig.staticHtmlInlineDeferCss) &&
    !stylesheetsIsEmpty;
  const shouldGenerateSitemap = Boolean(
    batfishConfig.sitemap && batfishConfig.siteOrigin
  );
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

  const outputDirectory = batfishConfig.outputDirectory;
  const assetsDirectory = path.join(
    outputDirectory,
    batfishConfig.publicAssetsPath
  );

  // For the static build, put everything Webpack makes in an assets/ subdirectory.
  const tailoredBatfishConfig = Object.assign({}, batfishConfig, {
    outputDirectory: assetsDirectory
  });

  let preloadScheduled = false;
  const scheduleStageModulePreload = () => {
    if (preloadScheduled) return;
    preloadScheduled = true;
    // Rspack compiles on native threads, so loading modules needed after
    // bundling in a setImmediate callback overlaps with that work instead of
    // delaying the first compiler run.
    setImmediate(() => {
      loadBuildHtml().catch(() => {});
      if (shouldInlineCss) {
        loadInlineCss().catch(() => {});
      }
    });
  };

  const buildClient = () => {
    emitNotification('Bundling files for the browser ...');
    return createWebpackConfigClient(tailoredBatfishConfig)
      .then((config: any) => {
        scheduleStageModulePreload();
        return webpackCompilePromise(config);
      })
      .then((stats: BatfishCompilerStats) => {
        emitNotification(
          appendTaskTime(
            'Finished bundling files for the browser',
            stats.startTime,
            stats.endTime
          )
        );
        if (tailoredBatfishConfig.webpackStats) {
          return writeWebpackStats(outputDirectory, stats);
        }
      });
  };

  const buildStatic = () => {
    emitNotification('Processing files for static HTML ...');
    return createWebpackConfigStatic(tailoredBatfishConfig)
      .then(webpackCompilePromise)
      .then((stats: BatfishCompilerStats) => {
        emitNotification(
          appendTaskTime(
            'Finished processing files for static HTML',
            stats.startTime,
            stats.endTime
          )
        );
      });
  };

  // The compiled CSS filename will differ depending on whether this is a
  // production build or not. So it needs to be a variable.
  let cssFilename: string | undefined;

  const inlineCssInHtml = () => {
    if (!cssFilename) {
      return Promise.resolve();
    }
    return loadInlineCss().then((inlineCss) => {
      return inlineCss(outputDirectory, cssFilename, {
        verbose: batfishConfig.verbose,
        minified: batfishConfig.production,
        onNotification: emitNotification
      });
    });
  };

  const logTask = (description: any, task: any) => {
    emitNotification(`${capitalize(description)} ...`);
    const startTime = now();
    return task().then(() => {
      emitNotification(appendTaskTime(`Finished ${description}`, startTime));
    });
  };

  const buildCss = () => {
    return compileStylesheets(batfishConfig, assetsDirectory).then(
      (filename: string | undefined) => {
        cssFilename = filename;
      }
    );
  };

  const buildStartTime = now();
  setImmediate(() => {
    emitNotification('Starting build ...');
    reportProgress('Starting build ...');
  });

  const setupLabel = stylesheetsIsEmpty
    ? 'Bundling assets and copying files ...'
    : 'Bundling assets and compiling CSS ...';

  maybeClearOutputDirectory(batfishConfig)
    .then(() => {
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
            return nonPageFiles.copy(batfishConfig);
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
      return Promise.all(tasks);
    })
    .then(() => {
      reportProgress('Writing static HTML ...');
      return logTask('writing static HTML', () => {
        return loadBuildHtml().then((buildHtml) => {
          return buildHtml(batfishConfig, cssFilename);
        });
      }).then(() => {
        completeProgress(progressWeights.html, 'Writing static HTML ...');
      });
    })
    .then(() => {
      if (!shouldInlineCss) return;
      reportProgress('Inlining CSS in static HTML ...');
      return logTask('inlining CSS in static HTML', () => {
        return inlineCssInHtml();
      }).then(() => {
        completeProgress(
          progressWeights.inlineCss,
          'Inlining CSS in static HTML ...'
        );
      });
    })
    .then(() => {
      if (!shouldGenerateSitemap) return;
      reportProgress('Building sitemap ...');
      return logTask('building sitemap', () => {
        return generateSitemap(batfishConfig);
      }).then(() => {
        completeProgress(progressWeights.sitemap, 'Building sitemap ...');
      });
    })
    .then(() => {
      reportProgress('Cleaning up temporary files ...');
      return logTask('cleaning up temporary files', () => {
        return cleanUpTempFiles(batfishConfig);
      }).then(() => {
        completeProgress(
          progressWeights.cleanup,
          'Cleaning up temporary files ...'
        );
      });
    })
    .then(() => {
      completedProgressWeight = totalProgressWeight;
      reportProgress('Build complete', true);
      emitNotification(appendTaskTime('Finished build', buildStartTime));
      emitter.emit(constants.EVENT_DONE);
    })
    .catch(emitError);

  return emitter;
}

export default build;
