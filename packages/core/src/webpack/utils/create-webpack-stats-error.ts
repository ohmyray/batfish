import type { BatfishCompilerStats } from '@israyyo/batfish-types';

import errorTypes from '../../shared/errors/error-types';

function createWebpackStatsError(stats: BatfishCompilerStats) {
  const error = new errorTypes.WebpackCompilationError();
  error.stats = stats;
  return error;
}

export default createWebpackStatsError;
