import http from 'http';
import { Context, Service } from 'cordis';
import { createLazyModule } from '../helpers/lazy';
import type {
  BatfishConfig,
  BatfishDevServer,
  BatfishPageData
} from '@israyyo/batfish-types';

const loadPort = createLazyModule<any>(() => import('../../server/get-port'));
const loadDevServer = createLazyModule<any>(
  () => import('../../server/dev-server')
);
const loadConnect = createLazyModule<any>(() => import('connect'));
const loadStaticMiddleware = createLazyModule<any>(
  () => import('../../server/middleware/static-server-middleware')
);

export default class BatfishServer extends Service {
  static inject = ['batfishReporter', 'batfishContent'];
  private readonly serviceContext: Context;
  private readonly stoppedDevServers = new WeakSet<object>();

  constructor(ctx: Context) {
    super(ctx, 'batfishServer');
    this.serviceContext = ctx;
  }

  async checkPort(
    port: number,
    notify?: (message: string) => void,
    options?: { strictPort?: boolean; host?: string }
  ): Promise<number> {
    const { getPort, portInUsageMessages, portInUseError } = await loadPort();
    const actualPort = await getPort(port, options?.host);
    if (actualPort === port || port === 0) {
      return actualPort;
    }
    if (options?.strictPort) {
      throw await portInUseError(port);
    }
    const messages = await portInUsageMessages(port);
    const notifyMessage = (message: string) => {
      this.serviceContext.batfishReporter.notify(message);
      if (notify) notify(message);
    };
    []
      .concat(messages)
      .forEach((message: any) => notifyMessage(String(message)));
    return actualPort;
  }

  async startDevServer(
    config: BatfishConfig,
    actualPort: number
  ): Promise<BatfishDevServer> {
    const startServer = await loadDevServer();
    const server = await startServer(config, actualPort);
    this.serviceContext.effect(() => () => this.stopDevServer(server));
    return server;
  }

  stopDevServer(server: BatfishDevServer | null | undefined): void {
    if (!server || typeof server.exit !== 'function') return;
    if (typeof server === 'object') {
      if (this.stoppedDevServers.has(server)) return;
      this.stoppedDevServers.add(server);
    }
    server.exit();
  }

  async getPagesData(
    config: BatfishConfig
  ): Promise<Record<string, BatfishPageData>> {
    return this.serviceContext.batfishContent.getPagesData(config);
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
    const server = http.createServer(app);
    this.serviceContext.effect(() => () => this.closeServer(server));
    return server;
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
