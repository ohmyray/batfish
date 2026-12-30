import type { BatfishCompilerStats } from '@israyyo/batfish-types';

import { rspack } from '@rspack/core';
import createWebpackStatsError from './create-webpack-stats-error';
import wrapError from '../../shared/errors/wrap-error';
import errorTypes from '../../shared/errors/error-types';

function webpackCompilePromise(
  webpackConfig: Record<string, any>
): Promise<BatfishCompilerStats> {
  return new Promise<BatfishCompilerStats>(
    (resolve: any, reject: (reason?: any) => void) => {
      let compiler;
      try {
        compiler = rspack(webpackConfig);
      } catch (initializationError) {
        return reject(
          wrapError(initializationError, errorTypes.WebpackFatalError)
        );
      }
      compiler.run((fatalError: any, stats: any) => {
        const finish = () => {
          if (fatalError) {
            return reject(wrapError(fatalError, errorTypes.WebpackFatalError));
          }
          if (stats.hasErrors()) {
            return reject(createWebpackStatsError(stats));
          }
          resolve(stats);
        };
        if (typeof compiler.close === 'function') {
          compiler.close((closeError: any) => {
            if (closeError) {
              return reject(
                wrapError(closeError, errorTypes.WebpackFatalError)
              );
            }
            finish();
          });
        } else {
          finish();
        }
      });
    }
  );
}

export default webpackCompilePromise;
