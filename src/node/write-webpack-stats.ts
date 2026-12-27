'use strict';

import fs from 'fs';
import pify from 'pify';
import path from 'path';
import constants from './constants';

function writeWebpackStats(outputDirectory: any, stats: BatfishCompilerStats) {
  return pify(fs.writeFile)(
    path.join(outputDirectory, constants.STATS_BASENAME),
    JSON.stringify(stats.toJson())
  );
}

export default writeWebpackStats;
