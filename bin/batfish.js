#!/usr/bin/env node
'use strict';

// Load each command module only when it is selected. Importing the dev server
// and Rspack eagerly costs hundreds of milliseconds even for --help and
// lightweight commands.
const commandPaths = {
  start: '../dist/node/start',
  build: '../dist/node/build',
  'serve-static': '../dist/node/serve-static',
  'write-babelrc': '../dist/node/write-babelrc'
};

const description = `Build websites with batfish.`;
function buildRawHelp(chalk) {
  return `
${chalk.bold('Usage')}
  batfish <command> [options]

  You must provide a batfish configuration module, either with
  batfish.config.js in process.cwd() or with the --config option.

${chalk.bold('Commands')}
  start            Start a development server.
  build            Build the static site.
  serve-static     Serve the static site.
  write-babelrc    Write a .babelrc file that other processes,
                   like your test runner, can use.

${chalk.bold('Shared options')}
  -c, --config     Path to your configuration module.
                   Default: batfish.config.js
  -V, --verbose    Log extra stats.

${chalk.bold(`${chalk.magenta('start')} options`)}
  -p, --port       Server port. Default: 8080.
  -i, --include    Build only the specified page(s). Value
                   is a glob relative to the root of your site.
  --production     Build as though for production.
  --no-clear       Do not clear the destination directory.
  -b, --browsers   A comma-separated browserslist string
                   specifying the browsers you want to support
                   during this dev build. Or "false" if you
                   want to support all your production browsers.

${chalk.bold(`${chalk.magenta('build')} options`)}
  -d, --debug      Build for debugging, not for production.
  --no-clear       Do not clear the destination directory.
  -s, --stats      Generate Rspack statistics.

${chalk.bold(`${chalk.magenta('serve-static')} options`)}
  -p, --port       Server port. Default: 8080.

${chalk.bold(`${chalk.magenta('write-babelrc')} options`)}
  --target         "node" or "browser". Default: "node".
  --dir            Directory where .babelrc should be written.
                   Default: same directory as Batfish config.

${chalk.bold('Examples')}
  No options are required for any command.
    ${chalk.cyan('batfish start')}
    ${chalk.cyan('batfish build')}
    ${chalk.cyan('batfish serve-static')}
    ${chalk.cyan('batfish write-babelrc')}
  Build with your Batfish config in a special place.
    ${chalk.cyan('batfish build -c conf/bf.js')}
  Start with an alternate port.
    ${chalk.cyan('batfish start -p 9966')}
  Start but only build the /about pages.
    ${chalk.cyan('batfish start -i about/**')}
  Start but only build the /about/history page.
    ${chalk.cyan('batfish start --include about/history')}
  Start and build only for Chrome 60+.
    ${chalk.cyan('batfish start --browsers "Chrome >= 60"')}
`;
}

function formatHelp() {
  const chalk = require('chalk');
  const help = buildRawHelp(chalk)
    .replace(/^\n+|\n+$/g, '')
    .split('\n')
    .map((line) => (line.length ? `  ${line}` : ''))
    .join('\n');
  return `\n  ${description}\n\n${help}\n`;
}

function showHelp(code = 2) {
  console.log(formatHelp());
  process.exit(code);
}

const rawArgs = process.argv.slice(2);
if (rawArgs.length === 1 && rawArgs[0] === '--help') {
  showHelp(0);
}
if (rawArgs.length === 1 && rawArgs[0] === '--version') {
  console.log(require('../package.json').version);
  process.exit(0);
}

const parseCli = require('./cli-parser');
const chalk = require('chalk');
const path = require('path');
const fs = require('fs');
const batfishLog = require('../dist/node/batfish-log');
const constants = require('../dist/node/constants');

const cli = parseCli(rawArgs);

const logCliError = (message) => {
  batfishLog.error(`${chalk.red.bold('CLI error:')} ${message}`);
};

const command = cli.input[0];
if (
  command === undefined ||
  !Object.prototype.hasOwnProperty.call(commandPaths, command)
) {
  logCliError('You must specify a valid command.');
  showHelp();
}

const isDefaultConfigPath = cli.flags.config === undefined;
let configPath;
if (cli.flags.config) {
  configPath = path.isAbsolute(cli.flags.config)
    ? cli.flags.config
    : path.join(process.cwd(), cli.flags.config);
} else {
  configPath = path.join(process.cwd(), 'batfish.config.js');
}

let config = {};
if (configPath) {
  try {
    if (fs.existsSync(configPath)) {
      const configModule = require(configPath);
      if (typeof configModule !== 'function') {
        logCliError(
          'Your configuration module must export a function that returns an object.'
        );
        process.exit(2);
      }
      config = configModule();
    }
  } catch (error) {
    if (!isDefaultConfigPath) {
      logCliError(
        `Failed to load configuration module from ${chalk.underline(
          configPath
        )}`
      );
    }
    throw error;
  }
}

if (cli.flags.production) {
  config.production = cli.flags.production;
} else if (command === 'build') {
  config.production = true;
}
if (cli.flags.debug) {
  config.production = !cli.flags.debug;
}
if (cli.flags.port) {
  config.port = cli.flags.port;
}
if (cli.flags.verbose) {
  config.verbose = cli.flags.verbose;
}
if (cli.flags.stats) {
  config.webpackStats = true;
}
if (command === 'start' && cli.flags.include) {
  config.includePages = [].concat(cli.flags.include);
}
if (cli.flags.clear === false) {
  config.clearOutputDirectory = false;
}
if (command === 'start' && cli.flags.browsers) {
  config.devBrowserslist =
    cli.flags.browsers === 'false' ? false : cli.flags.browsers;
}

const projectDirectory = path.dirname(configPath);

(() => {
  if (command === 'write-babelrc') {
    const writeBabelrc = require(commandPaths[command]);
    writeBabelrc(config, {
      projectDirectory,
      outputDirectory: cli.flags.dir,
      target: cli.flags.target
    });
    return;
  }

  const executeCommand = require(commandPaths[command]);
  const emitter = executeCommand(config, projectDirectory);
  // Setting process.title is relatively expensive on macOS. Only do it for
  // interactive runs, where the title in process listings is actually seen.
  if (process.stdout.isTTY) {
    setImmediate(() => {
      process.title = 'batfish';
    });
  }
  const createProgressReporter = require('../dist/node/progress');
  const progress = createProgressReporter({
    enabled:
      (command === 'build' || command === 'start') &&
      Boolean(process.stdout.isTTY) &&
      process.env.TERM !== 'dumb' &&
      !process.env.CI
  });
  emitter.on(constants.EVENT_PROGRESS, (update) => {
    progress.update(update);
  });
  emitter.on(constants.EVENT_NOTIFICATION, (message) => {
    progress.log(() => {
      batfishLog.log(message);
    });
  });
  emitter.on(constants.EVENT_ERROR, (error) => {
    progress.stop();
    const getLoggableErrorMessage = require('../dist/node/get-loggable-error-message');
    const renderPrettyErrorStack = require('../dist/node/render-pretty-error-stack');
    const niceMessage = getLoggableErrorMessage(error);
    if (niceMessage) {
      batfishLog.error(niceMessage);
    } else {
      batfishLog.error(renderPrettyErrorStack(error));
    }
    if (command !== 'start') {
      process.exit(1);
    }
  });
})();
