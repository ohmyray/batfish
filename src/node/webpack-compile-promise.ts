'use strict';

import { rspack } from '@rspack/core';
import createWebpackStatsError from './create-webpack-stats-error';
import wrapError from './wrap-error';
import errorTypes from './error-types';

function webpackCompilePromise(webpackConfig: Record<string, any>): Promise<BatfishCompilerStats> {
  return new Promise<BatfishCompilerStats>((resolve: any, reject: (reason?: any) => void) => {
    let compiler;
    try {
      compiler = rspack(webpackConfig);
    } catch (initializationError) {
      return reject(
        wrapError(initializationError, errorTypes.WebpackFatalError)
      );
    }
    compiler.run((fatalError: any, stats: any) => {
      if (fatalError) {
        return reject(wrapError(fatalError, errorTypes.WebpackFatalError));
      }
      if (stats.hasErrors()) {
        return reject(createWebpackStatsError(stats));
      }
      resolve(stats);
    });
  });
}

export default webpackCompilePromise;
