'use strict';

import chalk from 'chalk';
import type { Context } from 'cordis';
import type {
  BatfishDevServer,
  BatfishReloadEvent
} from '@israyyo/batfish-types';
import serverInitMessage from '../../server/server-init-message';

const startPlugin = {
  name: 'batfish-start',
  inject: [
    'batfishConfig',
    'batfishReporter',
    'batfishWorkspace',
    'batfishStylesheets',
    'batfishAssets',
    'batfishServer',
    'batfishWatcher'
  ],
  async apply(ctx: Context): Promise<void> {
    const configService = ctx.batfishConfig;
    const batfishConfig = configService.config;
    const reporter = ctx.batfishReporter;
    const emitError = (error: unknown) => reporter.error(error);
    const emitNotification = (...messages: string[]) =>
      reporter.notifyAll(...messages);

    try {
      const checkPort = ctx.batfishServer.checkPort(
        batfishConfig.port,
        (message) => emitNotification(message)
      );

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

      let server: BatfishDevServer | undefined;
      let actualPort: number | undefined;
      let firstCompileDone = false;
      let devServerReady = false;
      let readyEmitted = false;
      const reload = (event: BatfishReloadEvent) => {
        if (server && typeof server.reload === 'function') {
          server.reload(event);
        }
      };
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

      // Start lazy-loading and launching the Webpack watcher immediately so
      // its first compilation overlaps CSS compilation, asset copying, and
      // dev server setup.
      const webpackWatcherPromise = ctx.batfishWatcher.watchWebpack(
        batfishConfig,
        {
          onFirstCompile: () => {
            firstCompileDone = true;
            announceReady();
          },
          onNotification: emitNotification,
          onError: emitError,
          onReload: reload
        }
      );

      const [actualPortResult, , , stopWebpackWatcher] = (await Promise.all([
        trackSetup(checkPort),
        trackSetup(
          ctx.batfishStylesheets.compile(batfishConfig).catch(emitError)
        ),
        trackSetup(ctx.batfishAssets.copy(batfishConfig)),
        webpackWatcherPromise
      ])) as [number, unknown, unknown, (() => void) | undefined];
      actualPort = actualPortResult;
      if (typeof stopWebpackWatcher === 'function') {
        ctx.effect(() => stopWebpackWatcher);
      }

      reporter.progressAt(55, 'Starting dev server ...');
      server = await ctx.batfishServer.startDevServer(
        batfishConfig,
        actualPort
      );
      devServerReady = true;
      ctx.effect(() => () => ctx.batfishServer.stopDevServer(server));

      const watcherOptions = {
        onError: emitError,
        onNotification: emitNotification,
        onReload: reload
      };
      const stopCssWatcher = await ctx.batfishWatcher.watchCss(
        batfishConfig,
        watcherOptions
      );
      if (typeof stopCssWatcher === 'function') {
        ctx.effect(() => stopCssWatcher);
      }

      const stopAssetWatcher = await ctx.batfishAssets.watch(
        batfishConfig,
        watcherOptions
      );
      if (typeof stopAssetWatcher === 'function') {
        ctx.effect(() => stopAssetWatcher);
      }

      reporter.progressAt(70, 'Compiling browser bundle ...');
      announceReady();
    } catch (error) {
      emitError(error);
    }
  }
};

export default startPlugin;
