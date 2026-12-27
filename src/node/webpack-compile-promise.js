'use strict';

import { rspack } from '@rspack/core';
import createWebpackStatsError from './create-webpack-stats-error';
import wrapError from './wrap-error';
import errorTypes from './error-types';

function webpackCompilePromise(webpackConfig) {
  return new Promise((resolve, reject) => {
    let compiler;
    try {
      compiler = rspack(webpackConfig);
    } catch (initializationError) {
      return reject(
        wrapError(initializationError, errorTypes.WebpackFatalError)
      );
    }
    compiler.run((fatalError, stats) => {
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
