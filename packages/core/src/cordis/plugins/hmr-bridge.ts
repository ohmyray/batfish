import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishConfig,
  BatfishDevServer,
  BatfishHmrContract,
  BatfishReloadEvent
} from '@israyyo/batfish-types';
import { createLazyModule } from '../helpers/lazy';
import BatfishRspackBridge from '../services/rspack';
import type { DevReloadState } from '../../watch/targeted-reload';

const loadTargetedReload = createLazyModule<any>(
  () => import('../../watch/targeted-reload')
);

/**
 * Development-only service that bridges watcher/compiler output to live
 * reload events and an attached dev server. Its reload queue is serialized so
 * rapidly emitted compilations cannot reorder targeted reload events.
 */
export default class HMRBridge extends Service implements BatfishHmrContract {
  static inject = ['batfishReporter'];

  private readonly serviceContext: Context;
  private server: BatfishDevServer | undefined;
  private lazyMiddleware: any;
  private removeLazyMiddleware: (() => void) | undefined;
  private lazyMiddlewareInstalled = false;
  private previousDevState: DevReloadState | undefined;
  private reloadQueue: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(ctx: Context) {
    super(ctx, 'batfishHmr');
    this.serviceContext = ctx;
    ctx.effect(() => {
      const off = ctx.on('batfish/reload', (event) => {
        this.forwardReload(event);
      });
      return () => {
        off();
        this.disposed = true;
        this.uninstallLazyMiddleware();
        this.server = undefined;
        this.lazyMiddleware = undefined;
        this.previousDevState = undefined;
        this.reloadQueue = Promise.resolve();
      };
    });
  }

  get attachedServer(): BatfishDevServer | undefined {
    return this.server;
  }

  attach(server: BatfishDevServer): () => void {
    if (this.disposed) return () => {};
    this.uninstallLazyMiddleware();
    this.server = server;
    this.installLazyMiddleware();
    return () => {
      if (this.server === server) {
        this.uninstallLazyMiddleware();
        this.server = undefined;
      }
    };
  }

  attachCompiler(compiler: any): void {
    if (this.disposed || !compiler) return;
    this.uninstallLazyMiddleware();
    this.lazyMiddleware = undefined;
    if (compiler.options && compiler.options.lazyCompilation) {
      this.lazyMiddleware =
        BatfishRspackBridge.lazyCompilationMiddleware(compiler);
    }
    this.installLazyMiddleware();
  }

  private installLazyMiddleware(): void {
    if (
      this.lazyMiddlewareInstalled ||
      !this.lazyMiddleware ||
      !this.server ||
      typeof this.server.use !== 'function'
    ) {
      return;
    }
    const remove = this.server.use(this.lazyMiddleware);
    this.lazyMiddlewareInstalled = true;
    this.removeLazyMiddleware =
      typeof remove === 'function' ? remove : undefined;
  }

  private uninstallLazyMiddleware(): void {
    if (this.removeLazyMiddleware) {
      this.removeLazyMiddleware();
    }
    this.removeLazyMiddleware = undefined;
    this.lazyMiddlewareInstalled = false;
  }

  emitReload(event: BatfishReloadEvent): void {
    if (this.disposed) return;
    this.serviceContext.emit('batfish/reload', event);
  }

  handleCompilation(
    config: BatfishConfig,
    stats: any,
    shouldNotify: boolean
  ): Promise<void> {
    const run = async () => {
      if (this.disposed) return;
      const targetedReload = await loadTargetedReload();
      const currentState: DevReloadState =
        await targetedReload.readDevReloadState(config, stats);
      const event: BatfishReloadEvent | undefined =
        shouldNotify && this.previousDevState
          ? targetedReload.createTargetedReloadEvent(
              this.previousDevState,
              currentState
            )
          : undefined;
      let nextEvent = event;
      if (shouldNotify && this.previousDevState) {
        if (
          currentState.routeSignature !== this.previousDevState.routeSignature
        ) {
          nextEvent = { type: 'reload' };
        } else {
          const hash =
            stats && typeof stats.hash === 'string' ? stats.hash : '';
          const routes =
            event && event.type === 'reload' ? event.routes : undefined;
          nextEvent = routes
            ? { type: 'hmr', hash, routes }
            : { type: 'hmr', hash };
        }
      } else if (!shouldNotify) {
        nextEvent = undefined;
      }
      this.previousDevState = currentState;
      if (nextEvent && !this.disposed) {
        this.emitReload(nextEvent);
      }
    };
    this.reloadQueue = this.reloadQueue.then(run).catch((error) => {
      if (!this.disposed) {
        this.serviceContext.batfishReporter.error(error);
      }
    });
    return this.reloadQueue;
  }

  private forwardReload(event: BatfishReloadEvent): void {
    if (this.disposed) return;
    if (this.server && typeof this.server.reload === 'function') {
      this.server.reload(event);
    }
  }
}
