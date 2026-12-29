'use strict';
import type { BatfishCompilerStats } from '@israyyo/batfish-types';

import fs from 'fs';
import pify from 'pify';
import path from 'path';
import constants from '../shared/constants';

// Rspack 2's stats.toJson() defaults to a summary only. Request the detailed
// asset/chunk/module data that `--stats` consumers expect.
const STATS_OPTIONS = {
  all: false,
  assets: true,
  chunks: true,
  modules: true,
  chunkModules: true,
  entrypoints: true,
  errors: true,
  warnings: true,
  hash: true,
  timings: true
};

function writeWebpackStats(outputDirectory: any, stats: BatfishCompilerStats) {
  return pify(fs.writeFile)(
    path.join(outputDirectory, constants.STATS_BASENAME),
    JSON.stringify(stats.toJson(STATS_OPTIONS))
  );
}

export default writeWebpackStats;
