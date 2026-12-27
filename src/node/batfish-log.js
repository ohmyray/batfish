'use strict';

const chalk = require('chalk');
const timestamp = require('time-stamp');

function prelude() {
  // @ts-expect-error time-stamp 的 CJS 类型声明不可调用
  return `[${chalk.grey(timestamp('HH:mm:ss'))} ${chalk.magenta('Batfish')}]`;
}

function loggableMessage(message) {
  return `${prelude()} ${message}`;
}

function log(message) {
  console.log(loggableMessage(message));
}

function error(message) {
  console.error(loggableMessage(message));
}

module.exports = {
  log,
  error
};
