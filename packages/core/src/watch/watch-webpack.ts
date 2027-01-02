import BatfishRspackBridge from '../cordis/services/rspack';
import chalk from 'chalk';
import { merge } from 'webpack-merge';
import appendTaskTime from '../shared/time/append-task-time';
import errorTypes from '../shared/errors/error-types';
import wrapError from '../shared/errors/wrap-error';
import constants from '../shared/constants';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import type {
  BatfishConfig,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';
import createWebpackConfigClient from '../webpack/config/create-webpack-config-client';
import createWebpackStatsError from '../webpack/utils/create-webpack-stats-error';
import watchContext from './watch-context';
import {
  createTargetedReloadEvent,
  readDevReloadState
} from './targeted-reload';
import type { DevReloadState } from './targeted-reload';
import { isEmpty } from '../shared/utils/helpers';
import joinUrlParts from '../shared/utils/join-url-parts';

export interface WatchWebpackDependencies {
  createClientConfig?: (config: BatfishConfig, options: any) => Promise<any>;
  watch?: (config: any, watchOptions: any, handler: any) => any;
  htmlPlugin?: (options: any) => any;
  watchContext?: (config: BatfishConfig, options: { onError: any }) => any;
  handleCompilation?: (
    config: BatfishConfig,
    stats: any,
    shouldNotify: boolean
  ) => Promise<void> | void;
  handleCompilationError?: (
    config: BatfishConfig,
    stats: any
  ) => Promise<void> | void;
  onCompiler?: (compiler: any) => void;
}

function watchWebpack(
  batfishConfig: BatfishConfig,
  options: BatfishWatcherOptions,
  dependencies?: WatchWebpackDependencies
) {
  const { onError, onNotification, onFirstCompile, onReload } = options;
  const createConfig = dependencies?.createClientConfig
    ? dependencies.createClientConfig
    : (config: BatfishConfig, configOptions: any) =>
        createWebpackConfigClient(config, configOptions);
  const watchCompiler = dependencies?.watch
    ? dependencies.watch
    : (config: any, watchOptions: any, handler: any) =>
        BatfishRspackBridge.watch(config, watchOptions, handler);
  const createHtmlPlugin = dependencies?.htmlPlugin
    ? dependencies.htmlPlugin
    : (pluginOptions: any) => BatfishRspackBridge.htmlPlugin(pluginOptions);
  const startContextWatcher = dependencies?.watchContext
    ? dependencies.watchContext
    : (config: BatfishConfig, contextOptions: any) =>
        watchContext(config, contextOptions);

  const cssBasename = isEmpty(batfishConfig.styles)
    ? ''
    : constants.BATFISH_CSS_BASENAME;
  const publicAssetsUrl = joinUrlParts(
    batfishConfig.base || '/',
    batfishConfig.assetsDir || 'assets',
    ''
  );
  const basePath = joinUrlParts(batfishConfig.base || '/', '');
  const htmlWebpackPluginOptions = {
    template: webpackRuntimePaths.htmlTemplatePath,
    templateParameters: (parameters: Record<string, any>) => ({
      ...parameters,
      cssBasename,
      publicAssetsUrl,
      basePath
    })
  };
  let lastHash: string | undefined;
  let hasCompiled = false;
  let firstCompileNotified = false;
  let disposed = false;
  let watching: any;
  let stopContextWatcher: (() => void) | undefined;
  let previousDevState: DevReloadState | undefined;
  let reloadQueue: Promise<void> = Promise.resolve();

  const enqueueReload = (stats: any, shouldNotify: boolean) => {
    reloadQueue = reloadQueue
      .then(async () => {
        if (disposed) return;
        const currentState = await readDevReloadState(batfishConfig, stats);
        const event =
          shouldNotify && previousDevState
            ? createTargetedReloadEvent(previousDevState, currentState)
            : undefined;
        previousDevState = currentState;
        if (event && onReload && !disposed) {
          onReload(event);
        }
      })
      .catch(onError);
  };

  createConfig(batfishConfig, { devServer: true })
    .then((clientConfig: any) => {
      if (disposed) return;
      // Create an HTML file to load the assets in the browser.
      const config = merge(clientConfig, {
        plugins: [createHtmlPlugin(htmlWebpackPluginOptions)]
      });

      const onCompilation = (compilationError: any, stats: any) => {
        if (compilationError || !stats) {
          onError(
            wrapError(
              compilationError || new Error('Compilation failed'),
              errorTypes.WebpackCompilationError
            )
          );
          return;
        }

        // Don't do anything if the compilation is just repetition.
        // There's often a series of many compilations with the same output.
        if (stats.hash === lastHash) return;
        lastHash = stats.hash;

        if (stats.hasErrors()) {
          onError(createWebpackStatsError(stats));
          if (dependencies?.handleCompilationError) {
            Promise.resolve(
              dependencies.handleCompilationError(batfishConfig, stats)
            ).catch(onError);
          }
          return;
        }

        if (!hasCompiled) {
          hasCompiled = true;
          onNotification(chalk.green.bold('Go!'));
          if (onFirstCompile) {
            onFirstCompile();
          }
        }

        if (batfishConfig.verbose) {
          onNotification(
            stats.toString({
              chunks: false,
              colors: true
            })
          );
        }
        onNotification(
          appendTaskTime('Webpack compiled', stats.startTime, stats.endTime)
        );
        if (dependencies?.handleCompilation) {
          Promise.resolve(
            dependencies.handleCompilation(
              batfishConfig,
              stats,
              firstCompileNotified
            )
          ).catch(onError);
        } else if (onReload) {
          enqueueReload(stats, firstCompileNotified);
        }
        firstCompileNotified = true;
      };

      try {
        watching = watchCompiler(
          config,
          {
            // Let Rspack watch page sources natively as well as shared source
            // files. Native watching preserves module-level dependency
            // invalidation (important for Vue SFC template HMR) while the
            // separate context watcher refreshes generated route modules.
            ignored: [/node_modules/]
          },
          onCompilation
        );
      } catch (error) {
        onError(wrapError(error, errorTypes.WebpackFatalError));
        return;
      }
      if (disposed) {
        watching.close();
        return;
      }
      if (watching && watching.compiler && dependencies?.onCompiler) {
        dependencies.onCompiler(watching.compiler);
      }

      // Watch pages separately, so we can rewrite the context module, which
      // will capture changes to front matter, page additions and deletions.
      // Rspack's own watcher handles source invalidation for HMR.
      const contextResult: any = startContextWatcher(batfishConfig, {
        onError
      });
      Promise.resolve(contextResult)
        .then((stop) => {
          if (typeof stop !== 'function') return;
          if (disposed) {
            stop();
          } else {
            stopContextWatcher = stop;
          }
        })
        .catch(onError);
    })
    .catch(onError);

  return () => {
    disposed = true;
    if (watching && typeof watching.close === 'function') {
      watching.close();
    }
    if (stopContextWatcher) {
      stopContextWatcher();
    }
  };
}

export default watchWebpack;
