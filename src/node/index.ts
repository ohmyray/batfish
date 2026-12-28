'use strict';

import { rspack } from '@rspack/core';
import batfishStart from './start';
import { createBatfishApp } from './cordis';

export default {
  start: batfishStart,
  build: require('./build'),
  serveStatic: require('./serve-static'),
  writeBabelrc: require('./write-babelrc'),
  createApp: createBatfishApp,
  rspack
};
