import chalk from 'chalk';
import type {
  BatfishAssetsContract,
  BatfishConfigServiceContract,
  BatfishDevServer,
  BatfishHmrContract,
  BatfishReporterContract,
  BatfishServerContract,
  BatfishStylesheetsContract,
  BatfishWatcherContract,
  BatfishWorkspaceContract
} from '@israyyo/batfish-types';
import serverInitMessage from '../../server/server-init-message';

export interface BatfishDevServerLifecycleInput {
  configService: BatfishConfigServiceContract;
  reporter: BatfishReporterContract;
  workspace: BatfishWorkspaceContract;
  stylesheets: BatfishStylesheetsContract;
  assets: BatfishAssetsContract;
  server: BatfishServerContract;
  watcher: BatfishWatcherContract;
  hmr: BatfishHmrContract;
  registerCleanup(cleanup: () => void): void;
  onFirstCompile(handler: () => void): () => void;
  emitReady(port: number): void;
}

/**
 * Run the development server startup lifecycle: clear output, start port
 * checks, CSS compilation, asset copying and the webpack watcher in parallel,
 * start and attach the dev server, register watchers, and announce readiness
 * after the first compile. All acquired resources are stopped exactly once
 * through the registered cleanup callback.
 */
export async function runDevServerLifecycle(
  input: BatfishDevServerLifecycleInput
): Promise<void> {
  const {
    configService,
    reporter,
    workspace,
    stylesheets,
    assets,
    server: serverService,
    watcher,
    hmr,
    registerCleanup,
    onFirstCompile,
    emitReady
  } = input;
  const batfishConfig = configService.config;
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
      serverService.stopDevServer(server);
    }
  };
  registerCleanup(stopAll);

  try {
    const checkPort = serverService.checkPort(batfishConfig.port);

    await workspace.clearOutput(batfishConfig);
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
      emitReady(actualPort);
    };
    const offFirstCompile = onFirstCompile(() => {
      firstCompileDone = true;
      announceReady();
    });
    registerCleanup(offFirstCompile);

    // Start lazy-loading and launching the Webpack watcher immediately so
    // its first compilation overlaps CSS compilation, asset copying, and
    // dev server setup.
    const webpackWatcherPromise = watcher
      .watchWebpack(batfishConfig)
      .then((stop) => {
        trackStop(stop);
        return stop;
      });

    const [actualPortResult] = (await Promise.all([
      trackSetup(checkPort),
      trackSetup(stylesheets.compile(batfishConfig).catch(emitError)),
      trackSetup(assets.copy(batfishConfig)),
      webpackWatcherPromise
    ])) as [number, unknown, unknown, unknown];
    actualPort = actualPortResult;
    if (stopped) return;

    reporter.progressAt(55, 'Starting dev server ...');
    server = await serverService.startDevServer(batfishConfig, actualPort);
    if (stopped) {
      serverService.stopDevServer(server);
      return;
    }
    trackStop(hmr.attach(server));
    devServerReady = true;

    trackStop(await stylesheets.watch(batfishConfig));
    trackStop(await assets.watch(batfishConfig));

    reporter.progressAt(70, 'Compiling browser bundle ...');
    announceReady();
  } catch (error) {
    emitError(error);
  }
}
