import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishConfig,
  BatfishDevServer,
  BatfishHmrContract,
  BatfishReloadEvent
} from '@israyyo/batfish-types';
import { createLazyModule } from '../helpers/lazy';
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
        this.server = undefined;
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
    this.server = server;
    return () => {
      if (this.server === server) {
        this.server = undefined;
      }
    };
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
      this.previousDevState = currentState;
      if (event && !this.disposed) {
        this.emitReload(event);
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
