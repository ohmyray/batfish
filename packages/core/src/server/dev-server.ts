'use strict';
import type {
  BatfishConfig,
  BatfishDevServer,
  BatfishReloadEvent
} from '@israyyo/batfish-types';
export type { BatfishDevServer } from '@israyyo/batfish-types';

import http from 'http';
import connect from 'connect';
import serveStatic from 'serve-static';
import startMiddleware from './middleware/start-middleware';
import joinUrlParts from '../shared/join-url-parts';

const LIVE_RELOAD_PATH = '_batfish/live-reload';
const HEARTBEAT_INTERVAL = 15000;

// Serve the static output directory with a tiny Server-Sent Events endpoint
// for live reload. This replaces browser-sync's full file-tree watcher and
// lets Batfish's own watchers decide whether to patch CSS or reload the page.
export default function startServer(
  batfishConfig: BatfishConfig,
  actualPort: number
): Promise<BatfishDevServer> {
  return new Promise((resolve, reject) => {
    const liveReloadPath = joinUrlParts(
      '/',
      batfishConfig.siteBasePath.replace(/^\/+|\/+$/g, ''),
      batfishConfig.publicAssetsPath.replace(/^\/+|\/+$/g, ''),
      LIVE_RELOAD_PATH
    ).replace(/\/+/g, '/');
    const clients = new Set<http.ServerResponse>();
    const app = connect();

    app.use(
      (
        req: http.IncomingMessage,
        res: http.ServerResponse,
        next: () => void
      ) => {
        const pathname = (req.url || '/').split('?')[0];
        if (pathname !== liveReloadPath) {
          next();
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no'
        });
        res.write('retry: 500\n\n');
        clients.add(res);
        req.on('close', () => {
          clients.delete(res);
        });
      }
    );

    startMiddleware(batfishConfig).forEach((middleware) => {
      app.use(middleware);
    });
    app.use(serveStatic(batfishConfig.outputDirectory));

    const server = http.createServer(app);
    const heartbeat = setInterval(() => {
      clients.forEach((client) => {
        if (!client.writableEnded) client.write(': ping\n\n');
      });
    }, HEARTBEAT_INTERVAL);
    heartbeat.unref();

    const close = () => {
      clearInterval(heartbeat);
      clients.forEach((client) => {
        if (!client.writableEnded) client.end();
      });
      clients.clear();
      server.close();
    };

    server.once('error', (error: Error) => {
      clearInterval(heartbeat);
      reject(error);
    });
    server.listen(actualPort, () => {
      const address = server.address();
      const port =
        typeof address === 'object' && address ? address.port : actualPort;
      resolve({
        port,
        reload(event: BatfishReloadEvent) {
          const payload = `event: ${event.type}\ndata: ${JSON.stringify(
            event
          )}\n\n`;
          clients.forEach((client) => {
            if (!client.writableEnded) client.write(payload);
          });
        },
        exit: close
      });
    });
  });
}
