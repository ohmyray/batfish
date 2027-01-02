import type {
  BatfishConfig,
  BatfishDevServer,
  BatfishReloadEvent
} from '@israyyo/batfish-types';
export type { BatfishDevServer } from '@israyyo/batfish-types';

import http from 'http';
import { randomUUID } from 'node:crypto';
import connect from 'connect';
import serveStatic from 'serve-static';
import startMiddleware from './middleware/start-middleware';
import joinUrlParts from '../shared/utils/join-url-parts';
import { handleOpenInEditorRequest } from './open-in-editor';

const LIVE_RELOAD_PATH = '_batfish/live-reload';
const OPEN_IN_EDITOR_PATH = '_batfish/open-in-editor';
const HEARTBEAT_INTERVAL = 15000;

type OverlayReloadEvent = Extract<BatfishReloadEvent, { type: 'overlay' }>;

function formatReloadEvent(event: BatfishReloadEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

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
      batfishConfig.base.replace(/^\/+|\/+$/g, ''),
      batfishConfig.assetsDir.replace(/^\/+|\/+$/g, ''),
      LIVE_RELOAD_PATH
    ).replace(/\/+/g, '/');
    const openInEditorPath = joinUrlParts(
      '/',
      batfishConfig.base.replace(/^\/+|\/+$/g, ''),
      batfishConfig.assetsDir.replace(/^\/+|\/+$/g, ''),
      OPEN_IN_EDITOR_PATH
    ).replace(/\/+/g, '/');
    const projectDirectory =
      (batfishConfig as any).projectDirectory || process.cwd();
    const clients = new Set<http.ServerResponse>();
    // Identify this server process so a page that reconnects after a dev-server
    // restart can tell it is talking to a new instance and reload fresh HTML.
    const serverInstanceId = randomUUID();
    const serverEvent = `event: server\ndata: ${JSON.stringify({
      instanceId: serverInstanceId
    })}\n\n`;
    let ready = false;
    // Overlay events are stateful: remember the latest one so a freshly loaded
    // page or reconnected SSE client immediately sees active compile/style
    // errors (or clears a stale overlay after the error was fixed).
    let lastOverlayEvent: OverlayReloadEvent | undefined;
    const extraMiddleware: Array<
      (req: any, res: any, next: (error?: any) => void) => void
    > = [];
    const app = connect();

    // Registered middleware (such as Rspack lazy compilation) runs before the
    // static and history-fallback handlers so it can inspect the full URL.
    app.use((req: any, res: any, next: any) => {
      let index = 0;
      const run = (error?: any) => {
        if (error) {
          next(error);
          return;
        }
        const middleware = extraMiddleware[index++];
        if (!middleware) {
          next();
          return;
        }
        try {
          middleware(req, res, run);
        } catch (middlewareError) {
          next(middlewareError);
        }
      };
      run();
    });

    app.use(
      (
        req: http.IncomingMessage,
        res: http.ServerResponse,
        next: () => void
      ) => {
        const pathname = (req.url || '/').split('?')[0];
        if (pathname === openInEditorPath) {
          handleOpenInEditorRequest(req, res, projectDirectory).catch(
            (error: unknown) => {
              if (res.writableEnded) return;
              if (!res.headersSent) {
                res.writeHead(500, {
                  'Content-Type': 'application/json; charset=utf-8'
                });
              }
              res.end(
                JSON.stringify({
                  ok: false,
                  error:
                    error instanceof Error
                      ? error.message
                      : 'Open in editor failed'
                })
              );
            }
          );
          return;
        }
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
        if (ready) {
          res.write(serverEvent);
        }
        if (lastOverlayEvent) {
          res.write(formatReloadEvent(lastOverlayEvent));
        }
        req.on('close', () => {
          clients.delete(res);
        });
      }
    );

    startMiddleware(batfishConfig).forEach((middleware) => {
      app.use(middleware);
    });
    app.use(serveStatic(batfishConfig.outDir));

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
        markReady() {
          if (ready) return;
          ready = true;
          clients.forEach((client) => {
            if (!client.writableEnded) client.write(serverEvent);
          });
        },
        reload(event: BatfishReloadEvent) {
          if (event.type === 'overlay') {
            lastOverlayEvent = event;
          }
          const payload = formatReloadEvent(event);
          clients.forEach((client) => {
            if (!client.writableEnded) client.write(payload);
          });
        },
        use(middleware: any) {
          if (typeof middleware !== 'function') return () => {};
          extraMiddleware.push(middleware);
          return () => {
            const index = extraMiddleware.indexOf(middleware);
            if (index !== -1) extraMiddleware.splice(index, 1);
          };
        },
        exit: close
      });
    });
  });
}
