'use strict';

import EventEmitter from 'events';
import connect from 'connect';
import http from 'http';
import validateConfig from './validate-config';
import getPagesData from './get-pages-data';
import constants from './constants';
import staticServerMiddleware from './server-middleware/static-server-middleware';
import serverInitMessage from './server-init-message';
import getPortModule from './get-port';
const { getPort, portInUsageMessages } = getPortModule;

function serveStatic(rawConfig: any, projectDirectory: string) {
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

  Promise.all([getPagesData(batfishConfig), checkPort])
    .then(([pagesData, actualPort]: any) => {
      const app = connect();
      staticServerMiddleware(batfishConfig, pagesData).forEach(
        (middleware: any) => {
          app.use(middleware);
        }
      );
      const server = http.createServer(app);
      server.on('error', emitError);
      server.on('listening', () => {
        emitNotification(serverInitMessage(batfishConfig, actualPort));
      });
      server.listen(actualPort);
    })
    .catch(emitError);

  return emitter;
}

export default serveStatic;
