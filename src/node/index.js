'use strict';

const webpack = require('webpack');
const batfishStart = require('./start');

module.exports = {
  start: batfishStart,
  build: require('./build'),
  serveStatic: require('./serve-static'),
  writeBabelrc: require('./write-babelrc'),
  webpack
};
