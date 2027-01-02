import { Service } from 'cordis';
import type { Context } from 'cordis';
import type { BatfishDevServerPluginContract } from '@israyyo/batfish-types';
import { runDevServerLifecycle } from '../helpers/dev-server-lifecycle';

/**
 * Development-only orchestration plugin. Runs the dev setup pipeline and
 * attaches the dev server to `batfishHmr` so live reload events can reach
 * connected browsers. The command plugin only triggers `start()`.
 */
export default class DevServerPlugin
  extends Service
  implements BatfishDevServerPluginContract
{
  static inject = [
    'batfishConfig',
    'batfishReporter',
    'batfishWorkspace',
    'batfishStylesheets',
    'batfishAssets',
    'batfishServer',
    'batfishWatcher',
    'batfishHmr'
  ];

  private readonly serviceContext: Context;
  private startPromise: Promise<void> | undefined;

  constructor(ctx: Context) {
    super(ctx, 'batfishDevServer');
    this.serviceContext = ctx;
  }

  start(): Promise<void> {
    if (!this.startPromise) {
      const ctx = this.serviceContext;
      this.startPromise = runDevServerLifecycle({
        configService: ctx.batfishConfig,
        reporter: ctx.batfishReporter,
        workspace: ctx.batfishWorkspace,
        styles: ctx.batfishStylesheets,
        assets: ctx.batfishAssets,
        server: ctx.batfishServer,
        watcher: ctx.batfishWatcher,
        hmr: ctx.batfishHmr,
        registerCleanup: (cleanup) => {
          ctx.effect(() => cleanup);
        },
        onFirstCompile: (handler) =>
          ctx.on('batfish/watch/first-compile', handler),
        emitReady: (port) => ctx.emit('batfish/start/ready', port),
        emitStartupError: (error) => ctx.emit('batfish/start/error', error)
      });
    }
    return this.startPromise;
  }
}
