import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishConfig,
  BatfishDevCompileError,
  BatfishDevServer,
  BatfishHmrContract,
  BatfishReloadEvent
} from '@israyyo/batfish-types';
import { createLazyModule } from '../helpers/lazy';
import BatfishRspackBridge from '../services/rspack';
import type { DevReloadState } from '../../watch/targeted-reload';
import { extractCompileErrors } from '../../watch/extract-compile-errors';

const ERROR_OVERLAY_DEBOUNCE_MS = 200;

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
  private errorOverlayTimer: ReturnType<typeof setTimeout> | undefined;
  private errorOverlayVisible = false;
  private pendingCompileErrors: BatfishDevCompileError[] | undefined;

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
        this.clearErrorOverlayTimer();
        this.uninstallLazyMiddleware();
        this.server = undefined;
        this.lazyMiddleware = undefined;
        this.previousDevState = undefined;
        this.reloadQueue = Promise.resolve();
        this.errorOverlayVisible = false;
        this.pendingCompileErrors = undefined;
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
    // A successful compilation supersedes any pending or visible error
    // overlay. Clear it before the queued HMR/reload event is emitted so the
    // browser removes the overlay and can apply the hot update immediately.
    this.clearErrorOverlay();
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

  handleCompilationError(_config: BatfishConfig, stats: any): void {
    if (this.disposed || !this.server) return;
    const errors = extractCompileErrors(stats);
    if (errors.length === 0) return;
    this.pendingCompileErrors = errors;
    this.clearErrorOverlayTimer();
    const timer = setTimeout(() => {
      this.errorOverlayTimer = undefined;
      if (this.disposed || !this.server || !this.pendingCompileErrors) return;
      this.errorOverlayVisible = true;
      this.emitReload({
        type: 'overlay',
        errors: this.pendingCompileErrors
      });
    }, ERROR_OVERLAY_DEBOUNCE_MS);
    // Do not keep a shutting-down process alive for a pending overlay update.
    (timer as any).unref?.();
    this.errorOverlayTimer = timer;
  }

  private clearErrorOverlayTimer(): void {
    if (this.errorOverlayTimer !== undefined) {
      clearTimeout(this.errorOverlayTimer);
      this.errorOverlayTimer = undefined;
    }
  }

  private clearErrorOverlay(): void {
    this.clearErrorOverlayTimer();
    this.pendingCompileErrors = undefined;
    // Transient compile errors that resolve within the debounce window never
    // reached the browser, so there is no overlay to clear.
    if (!this.errorOverlayVisible) return;
    this.errorOverlayVisible = false;
    if (!this.disposed) {
      this.emitReload({ type: 'overlay', errors: [] });
    }
  }

  private forwardReload(event: BatfishReloadEvent): void {
    if (this.disposed) return;
    if (this.server && typeof this.server.reload === 'function') {
      this.server.reload(event);
    }
  }
}
