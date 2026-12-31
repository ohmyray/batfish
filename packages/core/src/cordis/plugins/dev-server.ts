import chalk from 'chalk';
import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishDevServer,
  BatfishDevServerPluginContract
} from '@israyyo/batfish-types';
import serverInitMessage from '../../server/server-init-message';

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
      this.startPromise = runDevServerStart(this.serviceContext);
    }
    return this.startPromise;
  }
}

async function runDevServerStart(ctx: Context): Promise<void> {
  const configService = ctx.batfishConfig;
  const batfishConfig = configService.config;
  const reporter = ctx.batfishReporter;
  const emitError = (error: unknown) => reporter.error(error);
  const emitNotification = (...messages: string[]) =>
    reporter.notifyAll(...messages);

  let server: BatfishDevServer | undefined;
  const stops: Array<() => void> = [];
  let stopped = false;
  const trackStop = (stop: unknown) => {
    if (typeof stop !== 'function') return;
    if (stopped) {
      stop();
      return;
    }
    stops.push(stop as () => void);
  };
  const stopAll = () => {
    if (stopped) return;
    stopped = true;
    stops.forEach((stop) => {
      try {
        stop();
      } catch {
        // Continue stopping the remaining dev resources.
      }
    });
    if (server) {
      ctx.batfishServer.stopDevServer(server);
    }
  };
  ctx.effect(() => stopAll);

  try {
    const checkPort = ctx.batfishServer.checkPort(batfishConfig.port);

    await ctx.batfishWorkspace.clearOutput(batfishConfig);
    reporter.progressAt(5, 'Starting development server ...');
    emitNotification('Starting the development server.');
    emitNotification(chalk.yellow.bold('Wait ...'));
    let setupCompleted = 0;
    const trackSetup = <T>(promise: Promise<T>): Promise<T> => {
      return promise.then((result: T) => {
        setupCompleted += 1;
        reporter.progressAt(
          5 + setupCompleted * 15,
          'Starting development server ...'
        );
        return result;
      });
    };

    let actualPort: number | undefined;
    let firstCompileDone = false;
    let devServerReady = false;
    let readyEmitted = false;
    const announceReady = () => {
      if (
        !devServerReady ||
        actualPort === undefined ||
        !firstCompileDone ||
        readyEmitted
      ) {
        return;
      }
      readyEmitted = true;
      reporter.progressAt(100, 'Ready', true);
      emitNotification(serverInitMessage(batfishConfig, actualPort));
      ctx.emit('batfish/start/ready', actualPort);
    };
    const offFirstCompile = ctx.on('batfish/watch/first-compile', () => {
      firstCompileDone = true;
      announceReady();
    });
    ctx.effect(() => offFirstCompile);

    // Start lazy-loading and launching the Webpack watcher immediately so
    // its first compilation overlaps CSS compilation, asset copying, and
    // dev server setup.
    const webpackWatcherPromise = ctx.batfishWatcher
      .watchWebpack(batfishConfig)
      .then((stop) => {
        trackStop(stop);
        return stop;
      });

    const [actualPortResult] = (await Promise.all([
      trackSetup(checkPort),
      trackSetup(
        ctx.batfishStylesheets.compile(batfishConfig).catch(emitError)
      ),
      trackSetup(ctx.batfishAssets.copy(batfishConfig)),
      webpackWatcherPromise
    ])) as [number, unknown, unknown, unknown];
    actualPort = actualPortResult;
    if (stopped) return;

    reporter.progressAt(55, 'Starting dev server ...');
    server = await ctx.batfishServer.startDevServer(batfishConfig, actualPort);
    if (stopped) {
      ctx.batfishServer.stopDevServer(server);
      return;
    }
    trackStop(ctx.batfishHmr.attach(server));
    devServerReady = true;

    trackStop(await ctx.batfishStylesheets.watch(batfishConfig));
    trackStop(await ctx.batfishAssets.watch(batfishConfig));

    reporter.progressAt(70, 'Compiling browser bundle ...');
    announceReady();
  } catch (error) {
    emitError(error);
  }
}
