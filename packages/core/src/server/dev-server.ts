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

function formatEventFrame(
  event:
    | BatfishReloadEvent
    | { type: 'server'; instanceId: string; hash?: string },
  id: number
): string {
  const payload =
    event.type === 'server'
      ? event.hash
        ? { instanceId: event.instanceId, hash: event.hash }
        : { instanceId: event.instanceId }
      : event;
  return `event: ${event.type}\ndata: ${JSON.stringify(
    payload
  )}\nid: ${id}\n\n`;
}

function parseEventId(value: unknown): number | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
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
    let eventSequence = 0;
    let ready = false;
    // The latest successful browser compilation hash. New pages include it
    // with the server-ready event so they can detect that their scripts were
    // fetched between compilations and missed a fast HMR update.
    let currentBuildHash: string | undefined;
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
        const queryIndex = (req.url || '').indexOf('?');
        const querySince =
          queryIndex === -1
            ? undefined
            : parseEventId(
                new URLSearchParams((req.url || '').slice(queryIndex + 1)).get(
                  'since'
                )
              );
        const headerSince = parseEventId(req.headers['last-event-id']);
        const lastSeenId =
          querySince === undefined
            ? headerSince
            : headerSince === undefined
            ? querySince
            : Math.max(headerSince, querySince);
        if (ready) {
          res.write(
            formatEventFrame(
              {
                type: 'server',
                instanceId: serverInstanceId,
                hash: currentBuildHash
              },
              eventSequence
            )
          );
        }
        if (lastOverlayEvent) {
          res.write(formatEventFrame(lastOverlayEvent, eventSequence));
        }
        // If a page reconnects after missing a hot update or reload, a full
        // reload is the only safe way to catch up with every emitted asset.
        if (lastSeenId !== undefined && lastSeenId < eventSequence) {
          res.write(formatEventFrame({ type: 'reload' }, eventSequence));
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
    const host =
      typeof batfishConfig.host === 'string' && batfishConfig.host.trim()
        ? batfishConfig.host.trim()
        : undefined;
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
    const handleListening = () => {
      const address = server.address();
      const port =
        typeof address === 'object' && address ? address.port : actualPort;
      resolve({
        port,
        markReady(hash?: string) {
          if (typeof hash === 'string' && hash) {
            currentBuildHash = hash;
          }
          if (ready) return;
          ready = true;
          const payload = formatEventFrame(
            {
              type: 'server',
              instanceId: serverInstanceId,
              hash: currentBuildHash
            },
            eventSequence
          );
          clients.forEach((client) => {
            if (!client.writableEnded) client.write(payload);
          });
        },
        reload(event: BatfishReloadEvent) {
          if (event.type === 'overlay') {
            lastOverlayEvent = event;
          }
          if (event.type === 'hmr' && event.hash) {
            currentBuildHash = event.hash;
          }
          eventSequence += 1;
          const payload = formatEventFrame(event, eventSequence);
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
    };
    if (host) {
      server.listen(actualPort, host, handleListening);
    } else {
      server.listen(actualPort, handleListening);
    }
  });
}
