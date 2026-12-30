import { rspack, HtmlRspackPlugin } from '@rspack/core';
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

function watchWebpack(
  batfishConfig: BatfishConfig,
  options: BatfishWatcherOptions
) {
  const { onError, onNotification, onFirstCompile, onReload } = options;

  const cssBasename = isEmpty(batfishConfig.stylesheets)
    ? ''
    : constants.BATFISH_CSS_BASENAME;
  const publicAssetsUrl = joinUrlParts(
    batfishConfig.siteBasePath || '/',
    batfishConfig.publicAssetsPath || 'assets',
    ''
  );
  const htmlWebpackPluginOptions = {
    template: webpackRuntimePaths.htmlTemplatePath,
    templateParameters: (parameters: Record<string, any>) => ({
      ...parameters,
      cssBasename,
      publicAssetsUrl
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

  createWebpackConfigClient(batfishConfig, { devServer: true })
    .then((clientConfig: any) => {
      if (disposed) return;
      // Create an HTML file to load the assets in the browser.
      const config = merge(clientConfig, {
        plugins: [new HtmlRspackPlugin(htmlWebpackPluginOptions)]
      });

      let compiler;
      try {
        compiler = rspack(config);
      } catch (compilerInitializationError) {
        onError(
          wrapError(compilerInitializationError, errorTypes.WebpackFatalError)
        );
        return;
      }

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
        if (onReload) {
          enqueueReload(stats, firstCompileNotified);
        }
        firstCompileNotified = true;
      };

      watching = compiler.watch({ ignored: [/node_modules/] }, onCompilation);
      if (disposed) {
        if (watching && typeof watching.close === 'function') {
          watching.close();
        }
        return;
      }

      // Watch pages separately, so we can rewrite the context module, which
      // will capture changes to front matter, page additions and deletions.
      const contextResult: any = watchContext(batfishConfig, { onError });
      if (typeof contextResult === 'function') {
        stopContextWatcher = contextResult;
      }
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
