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

function sameOverlayErrors(
  a: BatfishDevCompileError[],
  b: BatfishDevCompileError[]
): boolean {
  return (
    a.length === b.length &&
    a.every(
      (error, index) =>
        error.message === b[index].message &&
        error.file === b[index].file &&
        error.code === b[index].code
    )
  );
}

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
  private pendingCompileErrors: BatfishDevCompileError[] | undefined;
  private visibleCompileErrors: BatfishDevCompileError[] = [];
  private styleErrors: BatfishDevCompileError[] = [];
  private lastOverlayErrors: BatfishDevCompileError[] = [];
  private compilationSettled = false;
  private readyServer: BatfishDevServer | undefined;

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
        this.pendingCompileErrors = undefined;
        this.visibleCompileErrors = [];
        this.styleErrors = [];
        this.lastOverlayErrors = [];
        this.compilationSettled = false;
        this.readyServer = undefined;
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
    if (this.compilationSettled) {
      this.markServerReady();
    }
    return () => {
      if (this.server === server) {
        this.uninstallLazyMiddleware();
        this.server = undefined;
        this.clearErrorOverlayTimer();
        this.pendingCompileErrors = undefined;
        this.visibleCompileErrors = [];
        this.styleErrors = [];
        this.lastOverlayErrors = [];
        if (this.readyServer === server) {
          this.readyServer = undefined;
        }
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

  private markServerReady(hash?: string): void {
    const server = this.server;
    if (!server || typeof server.markReady !== 'function') {
      return;
    }
    this.readyServer = server;
    server.markReady(hash);
  }

  handleCompilation(
    config: BatfishConfig,
    stats: any,
    shouldNotify: boolean
  ): Promise<void> {
    this.compilationSettled = true;
    const compilationHash =
      stats && typeof stats.hash === 'string' ? stats.hash : undefined;
    this.markServerReady(compilationHash);
    // A successful compilation supersedes any pending or visible compile
    // errors. Clear them before the queued HMR/reload event is emitted so the
    // browser removes the overlay and can apply the hot update immediately.
    // Stylesheet errors are tracked independently and stay visible until the
    // stylesheet watcher clears them.
    this.clearCompileErrors();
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
      this.visibleCompileErrors = this.pendingCompileErrors;
      this.pendingCompileErrors = undefined;
      this.syncErrorOverlay();
    }, ERROR_OVERLAY_DEBOUNCE_MS);
    // Do not keep a shutting-down process alive for a pending overlay update.
    (timer as any).unref?.();
    this.errorOverlayTimer = timer;
  }

  handleStyleErrors(errors: BatfishDevCompileError[]): void {
    if (this.disposed || !this.server) return;
    this.styleErrors = Array.isArray(errors) ? errors : [];
    this.syncErrorOverlay();
  }

  private clearErrorOverlayTimer(): void {
    if (this.errorOverlayTimer !== undefined) {
      clearTimeout(this.errorOverlayTimer);
      this.errorOverlayTimer = undefined;
    }
  }

  private clearCompileErrors(): void {
    this.clearErrorOverlayTimer();
    this.pendingCompileErrors = undefined;
    this.visibleCompileErrors = [];
    this.syncErrorOverlay();
  }

  private syncErrorOverlay(): void {
    const errors = [...this.visibleCompileErrors, ...this.styleErrors];
    if (sameOverlayErrors(errors, this.lastOverlayErrors)) return;
    this.lastOverlayErrors = errors;
    if (this.disposed) return;
    // Transient compile errors that resolve within the debounce window never
    // reach the browser because visibleCompileErrors stays empty.
    this.emitReload({ type: 'overlay', errors });
  }

  private forwardReload(event: BatfishReloadEvent): void {
    if (this.disposed) return;
    if (this.server && typeof this.server.reload === 'function') {
      this.server.reload(event);
    }
  }
}
