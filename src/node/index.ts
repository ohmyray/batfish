'use strict';

import { rspack } from '@rspack/core';
import batfishStart from './start';

export default {
  start: batfishStart,
  build: require('./build'),
  serveStatic: require('./serve-static'),
  writeBabelrc: require('./write-babelrc'),
  rspack
};
