'use strict';

import capitalize from 'lodash-es/capitalize.js';
import isEmpty from 'lodash-es/isEmpty.js';
import path from 'path';
import EventEmitter from 'events';
import createWebpackConfigClient from './create-webpack-config-client';
import createWebpackConfigStatic from './create-webpack-config-static';
import validateConfig from './validate-config';
import appendTaskTime from './append-task-time';
import inlineCss from './inline-css';
import generateSitemap from './generate-sitemap';
import compileStylesheets from './compile-stylesheets';
import cleanUpTempFiles from './clean-up-temp-files';
import constants from './constants';
import maybeClearOutputDirectory from './maybe-clear-output-directory';
import nonPageFiles from './non-page-files';
import writeWebpackStats from './write-webpack-stats';
import buildHtml from './build-html';
import webpackCompilePromise from './webpack-compile-promise';
import now from './now';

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
  const outputDirectory = batfishConfig.outputDirectory;
  const assetsDirectory = path.join(
    outputDirectory,
    batfishConfig.publicAssetsPath
  );

  // For the static build, put everything Webpack makes in an assets/ subdirectory.
  const tailoredBatfishConfig = Object.assign({}, batfishConfig, {
    outputDirectory: assetsDirectory
  });

  const buildClient = () => {
    emitNotification('Bundling files for the browser ...');
    return createWebpackConfigClient(tailoredBatfishConfig)
      .then(webpackCompilePromise)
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
    return inlineCss(outputDirectory, cssFilename, {
      verbose: batfishConfig.verbose,
      minified: batfishConfig.production,
      onNotification: emitNotification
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
  });

  maybeClearOutputDirectory(batfishConfig)
    .then(() => {
      const tasks: Promise<any>[] = [
        buildClient(),
        buildStatic(),
        logTask('copying non-page files', () => {
          return nonPageFiles.copy(batfishConfig);
        })
      ];
      if (!stylesheetsIsEmpty) {
        tasks.unshift(logTask('compiling css', buildCss));
      }
      return Promise.all(tasks);
    })
    .then(() => {
      return logTask('writing static HTML', () => {
        return buildHtml(batfishConfig, cssFilename);
      });
    })
    .then(() => {
      if (
        !batfishConfig.production ||
        !batfishConfig.staticHtmlInlineDeferCss ||
        stylesheetsIsEmpty
      ) {
        return;
      }
      return logTask('inlining CSS in static HTML', () => {
        return inlineCssInHtml();
      });
    })
    .then(() => {
      if (!batfishConfig.sitemap || !batfishConfig.siteOrigin) return;
      return logTask('building sitemap', () => {
        return generateSitemap(batfishConfig);
      });
    })
    .then(() => {
      return logTask('cleaning up temporary files', () => {
        return cleanUpTempFiles(batfishConfig);
      });
    })
    .then(() => {
      emitNotification(appendTaskTime('Finished build', buildStartTime));
      emitter.emit(constants.EVENT_DONE);
    })
    .catch(emitError);

  return emitter;
}

export default build;
