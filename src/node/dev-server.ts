'use strict';

import path from 'path';
import browserSync from 'browser-sync';
import startMiddleware from './server-middleware/start-middleware';

export default function startServer(batfishConfig, actualPort) {
  return new Promise((resolve, reject) => {
    const bs = browserSync.create();
    const server = bs.init(
      {
        port: actualPort,
        server: {
          baseDir: batfishConfig.outputDirectory
        },
        files: [path.join(batfishConfig.outputDirectory, '**/*.*')],
        middleware: startMiddleware(batfishConfig),
        logLevel: 'silent',
        open: false,
        notify: false,
        offline: true,
        reloadDebounce: 500,
        injectChanges: true
      },
      (error) => {
        if (error) {
          reject(error);
        } else {
          resolve(server);
        }
      }
    );
  });
}
