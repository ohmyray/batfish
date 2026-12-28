'use strict';

import chalk from 'chalk';
import EventEmitter from 'events';
import constants from './constants';
import validateConfig from './validate-config';
import compileStylesheets from './compile-stylesheets';
import watchCss from './watch-css';
import watchWebpack from './watch-webpack';
import maybeClearOutputDirectory from './maybe-clear-output-directory';
import serverInitMessage from './server-init-message';
import devServer from './dev-server';
import nonPageFiles from './non-page-files';
import getPortModule from './get-port';
const { getPort, portInUsageMessages } = getPortModule;

function start(rawConfig: any, projectDirectory: string) {
  rawConfig = rawConfig || {};
  const emitter = new EventEmitter();
  const emitError = (error: any) => {
    emitter.emit(constants.EVENT_ERROR, error);
  };
  const emitNotification = (...messages: string[]) => {
    messages.forEach((message: string) =>
      emitter.emit(constants.EVENT_NOTIFICATION, message)
    );
  };
  const emitProgress = (percent: number, label: string, done = false) => {
    emitter.emit(constants.EVENT_PROGRESS, { percent, label, done });
  };

  let batfishConfig;
  try {
    batfishConfig = validateConfig(rawConfig, projectDirectory);
  } catch (configError) {
    // setImmediate allows us to return the emitter before emitting the error.
    setImmediate(() => {
      emitError(configError);
    });
    return emitter;
  }

  const checkPort = getPort(batfishConfig.port).then((actualPort: number) => {
    if (actualPort === batfishConfig.port) {
      return actualPort;
    }
    return portInUsageMessages(batfishConfig.port).then(
      (messages: string[]) => {
        emitNotification(...messages);
        return actualPort;
      }
    );
  });

  maybeClearOutputDirectory(batfishConfig)
    .then(() => {
      emitProgress(5, 'Starting development server ...');
      emitNotification('Starting the development server.');
      emitNotification(chalk.yellow.bold('Wait ...'));
      let setupCompleted = 0;
      const trackSetup = <T>(promise: Promise<T>): Promise<T> => {
        return promise.then((result: T) => {
          setupCompleted += 1;
          emitProgress(
            5 + setupCompleted * 15,
            'Starting development server ...'
          );
          return result;
        });
      };

      return Promise.all([
        trackSetup(checkPort),
        trackSetup(compileStylesheets(batfishConfig).catch(emitError)),
        trackSetup(nonPageFiles.copy(batfishConfig))
      ]);
    })
    .then(([actualPort]: any) => {
      emitProgress(55, 'Starting dev server ...');
      return devServer(batfishConfig, actualPort).then(() => {
        watchCss(batfishConfig, {
          onError: emitError,
          onNotification: emitNotification
        });

        nonPageFiles.watch(batfishConfig, {
          onError: emitError,
          onNotification: emitNotification
        });

        emitProgress(70, 'Compiling browser bundle ...');
        watchWebpack(batfishConfig, {
          onFirstCompile: () => {
            emitProgress(100, 'Ready', true);
            emitNotification(serverInitMessage(batfishConfig, actualPort));
          },
          onNotification: emitNotification,
          onError: emitError
        });
      });
    })
    .catch(emitError);

  return emitter;
}

export default start;
