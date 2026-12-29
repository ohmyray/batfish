'use strict';

import http from 'http';
import { Context, Service } from 'cordis';
import { createLazyModule } from './lazy';
import type {
  BatfishConfig,
  BatfishDevServer,
  BatfishPageData
} from '@israyyo/batfish-types';

const loadPort = createLazyModule<any>(() => import('../../server/get-port'));
const loadDevServer = createLazyModule<any>(
  () => import('../../server/dev-server')
);
const loadPagesData = createLazyModule<any>(
  () => import('../../build/get-pages-data')
);
const loadConnect = createLazyModule<any>(() => import('connect'));
const loadStaticMiddleware = createLazyModule<any>(
  () => import('../../server/middleware/static-server-middleware')
);

export default class BatfishServer extends Service {
  constructor(ctx: Context) {
    super(ctx, 'batfishServer');
  }

  async checkPort(
    port: number,
    notify?: (message: string) => void
  ): Promise<number> {
    const { getPort, portInUsageMessages } = await loadPort();
    const actualPort = await getPort(port);
    if (actualPort === port) {
      return actualPort;
    }
    const messages = await portInUsageMessages(port);
    if (notify) {
      [].concat(messages).forEach((message: any) => notify(String(message)));
    }
    return actualPort;
  }

  async startDevServer(
    config: BatfishConfig,
    actualPort: number
  ): Promise<BatfishDevServer> {
    const startServer = await loadDevServer();
    return startServer(config, actualPort);
  }

  stopDevServer(server: BatfishDevServer | null | undefined): void {
    if (server && typeof server.exit === 'function') {
      server.exit();
    }
  }

  async getPagesData(
    config: BatfishConfig
  ): Promise<Record<string, BatfishPageData>> {
    const getPagesData = await loadPagesData();
    return getPagesData(config);
  }

  async createStaticServer(
    config: BatfishConfig,
    pagesData: Record<string, BatfishPageData>
  ): Promise<http.Server> {
    const connect = await loadConnect();
    const staticServerMiddleware = await loadStaticMiddleware();
    const app = connect();
    staticServerMiddleware(config, pagesData).forEach((middleware: any) => {
      app.use(middleware);
    });
    return http.createServer(app);
  }

  closeServer(server: http.Server): Promise<void> {
    return new Promise((resolve) => {
      if (!server.listening) {
        resolve();
        return;
      }
      server.close(() => resolve());
    });
  }
}
