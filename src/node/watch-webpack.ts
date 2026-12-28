'use strict';

import { rspack, HtmlRspackPlugin } from '@rspack/core';
import path from 'path';
import chalk from 'chalk';
import { merge } from 'webpack-merge';
import appendTaskTime from './append-task-time';
import errorTypes from './error-types';
import wrapError from './wrap-error';
import constants from './constants';
import createWebpackConfigClient from './create-webpack-config-client';
import createWebpackStatsError from './create-webpack-stats-error';
import watchContext from './watch-context';
import { isEmpty } from './utils';

function watchWebpack(
  batfishConfig: BatfishConfig,
  options: BatfishWatcherOptions
) {
  const { onError, onNotification, onFirstCompile } = options;

  const cssBasename = isEmpty(batfishConfig.stylesheets)
    ? ''
    : constants.BATFISH_CSS_BASENAME;
  const htmlWebpackPluginOptions = {
    template: path.join(__dirname, '../webpack/html-webpack-template.ejs'),
    templateParameters: (parameters: Record<string, any>) => ({
      ...parameters,
      cssBasename
    })
  };
  let lastHash: string | undefined;
  let hasCompiled = false;
  let disposed = false;
  let watching: any;
  let stopContextWatcher: (() => void) | undefined;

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
