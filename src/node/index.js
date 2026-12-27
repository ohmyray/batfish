'use strict';

const { rspack } = require('@rspack/core');
const batfishStart = require('./start');

module.exports = {
  start: batfishStart,
  build: require('./build'),
  serveStatic: require('./serve-static'),
  writeBabelrc: require('./write-babelrc'),
  rspack
};
