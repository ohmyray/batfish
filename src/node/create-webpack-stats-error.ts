'use strict';

import errorTypes from './error-types';

function createWebpackStatsError(stats) {
  const error = new errorTypes.WebpackCompilationError();
  error.stats = stats;
  return error;
}

export default createWebpackStatsError;
