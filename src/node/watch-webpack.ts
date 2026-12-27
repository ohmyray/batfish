'use strict';

import _ from 'lodash';
import { rspack } from '@rspack/core';
import path from 'path';
import chalk from 'chalk';
import webpackMerge from 'webpack-merge';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import appendTaskTime from './append-task-time';
import errorTypes from './error-types';
import wrapError from './wrap-error';
import constants from './constants';
import createWebpackConfigClient from './create-webpack-config-client';
import createWebpackStatsError from './create-webpack-stats-error';
import watchContext from './watch-context';

function watchWebpack(batfishConfig: BatfishConfig, options: BatfishWatcherOptions) {
  const { onError, onNotification, onFirstCompile } = options;

  const htmlWebpackPluginOptions = {
    template: path.join(__dirname, '../webpack/html-webpack-template.ejs'),
    cssBasename: _.isEmpty(batfishConfig.stylesheets)
      ? ''
      : constants.BATFISH_CSS_BASENAME
  };
  let lastHash: string | undefined;
  let hasCompiled = false;

  createWebpackConfigClient(batfishConfig, { devServer: true })
    .then((clientConfig: any) => {
      // Create an HTML file to load the assets in the browser.
      const config = webpackMerge(clientConfig, {
        plugins: [new HtmlWebpackPlugin(htmlWebpackPluginOptions)]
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
        // Don't do anything if the compilation is just repetition.
        // There's often a series of many compilations with the same output.
        if (stats.hash === lastHash) return;
        lastHash = stats.hash;

        if (!hasCompiled) {
          hasCompiled = true;
          onNotification(chalk.green.bold('Go!'));
          if (onFirstCompile) {
            onFirstCompile();
          }
        }

        if (compilationError) {
          onError(
            wrapError(compilationError, errorTypes.WebpackCompilationError)
          );
          return;
        }

        if (stats.hasErrors()) {
          onError(createWebpackStatsError(stats));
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

      compiler.watch({ ignored: [/node_modules/] }, onCompilation);

      // Watch pages separately, so we can rewrite the context module, which
      // will capture changes to front matter, page additions and deletions.
      watchContext(batfishConfig, { onError });
    })
    .catch(onError);
}

export default watchWebpack;
