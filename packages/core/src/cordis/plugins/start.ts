'use strict';

import chalk from 'chalk';
import type { Context } from 'cordis';
import type { BatfishReloadEvent } from '@israyyo/batfish-types';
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

      const [actualPort] = (await Promise.all([
        trackSetup(checkPort),
        trackSetup(
          ctx.batfishStylesheets.compile(batfishConfig).catch(emitError)
        ),
        trackSetup(ctx.batfishAssets.copy(batfishConfig))
      ])) as [number, unknown, unknown];

      reporter.progressAt(55, 'Starting dev server ...');
      const server = await ctx.batfishServer.startDevServer(
        batfishConfig,
        actualPort
      );
      ctx.effect(() => () => ctx.batfishServer.stopDevServer(server));

      const reload =
        server && typeof server.reload === 'function'
          ? (event: BatfishReloadEvent) => server.reload(event)
          : undefined;
      const watcherOptions = {
        onError: emitError,
        onNotification: emitNotification,
        ...(reload ? { onReload: reload } : {})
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
      const stopWebpackWatcher = await ctx.batfishWatcher.watchWebpack(
        batfishConfig,
        {
          onFirstCompile: () => {
            reporter.progressAt(100, 'Ready', true);
            emitNotification(serverInitMessage(batfishConfig, actualPort));
            ctx.emit('batfish/start/ready', actualPort);
          },
          onNotification: emitNotification,
          onError: emitError,
          ...(reload ? { onReload: reload } : {})
        }
      );
      if (typeof stopWebpackWatcher === 'function') {
        ctx.effect(() => stopWebpackWatcher);
      }
    } catch (error) {
      emitError(error);
    }
  }
};

export default startPlugin;
