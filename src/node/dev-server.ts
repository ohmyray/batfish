'use strict';

import path from 'path';
import browserSync from 'browser-sync';
import startMiddleware from './server-middleware/start-middleware';

export default function startServer(
  batfishConfig: BatfishConfig,
  actualPort: number
) {
  return new Promise((resolve: any, reject: (reason?: any) => void) => {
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
      (error: any) => {
        if (error) {
          reject(error);
        } else {
          resolve(server);
        }
      }
    );
  });
}
