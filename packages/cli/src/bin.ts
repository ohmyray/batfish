#!/usr/bin/env node
'use strict';

// Enable Node's on-disk compile cache when available so repeated CLI runs
// don't re-compile the same dependency modules from source each time.
try {
  const nodeModule = require('module');
  if (typeof nodeModule.enableCompileCache === 'function') {
    nodeModule.enableCompileCache();
  }
} catch (error) {}

import type {
  BatfishConfigInput,
  BatfishEventEmitter,
  BatfishParsedCliArgs,
  BatfishProgress
} from '@israyyo/batfish-types';

const description = `Build websites with batfish.`;

function buildRawHelp(chalk: any): string {
  return `
${chalk.bold('Usage')}
  batfish <command> [options]

  You must provide a batfish configuration module, either with a
  batfish.config.* file in process.cwd() or with the --config option.

${chalk.bold('Commands')}
  start            Start a development server.
  build            Build the static site.
  serve-static     Serve the static site.
  write-babelrc    Write a .babelrc file that other processes,
                   like your test runner, can use.

${chalk.bold('Shared options')}
  -c, --config     Path to your configuration module. If omitted,
                   Batfish looks for batfish.config.js, .ts, .mts,
                   .mjs, or .cjs in process.cwd().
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
    ${chalk.cyan('batfish build -c conf/bf.ts')}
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

function formatHelp(): string {
  const chalk = require('chalk');
  const help = buildRawHelp(chalk)
    .replace(/^\n+|\n+$/g, '')
    .split('\n')
    .map((line: string) => (line.length ? `  ${line}` : ''))
    .join('\n');
  return `\n  ${description}\n\n${help}\n`;
}

function showHelp(code = 2): never {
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

const { BatfishCommand, BatfishEvent } = require('@israyyo/batfish-types');
const parseCliModule = require('./cli-parser');
const parseCli: (argv: string[]) => BatfishParsedCliArgs =
  parseCliModule.default || parseCliModule;
const resolveConfigPathModule = require('./config-path');
const resolveConfigPath: (
  explicitConfig: string | undefined,
  cwd: string
) => string =
  resolveConfigPathModule.resolveConfigPath || resolveConfigPathModule;
const chalk = require('chalk');
const path = require('path');
const fs = require('fs');
const batfishLog = require('@israyyo/batfish-core/batfish-log');
const cli: BatfishParsedCliArgs = parseCli(rawArgs);

const logCliError = (message: string) => {
  batfishLog.error(`${chalk.red.bold('CLI error:')} ${message}`);
};

const commandPaths: Record<string, string> = {
  [BatfishCommand.Start]: '@israyyo/batfish-core/start',
  [BatfishCommand.Build]: '@israyyo/batfish-core/build',
  [BatfishCommand.ServeStatic]: '@israyyo/batfish-core/serve-static',
  [BatfishCommand.WriteBabelrc]: '@israyyo/batfish-core/write-babelrc'
};

const command: string | undefined = cli.input[0];
if (
  command === undefined ||
  !Object.prototype.hasOwnProperty.call(commandPaths, command)
) {
  logCliError('You must specify a valid command.');
  showHelp();
}

const isDefaultConfigPath = cli.flags.config === undefined;
const configPath = resolveConfigPath(cli.flags.config, process.cwd());

let config: BatfishConfigInput = {};
if (configPath) {
  try {
    if (fs.existsSync(configPath)) {
      const loadedConfig = require(configPath);
      const configModule =
        typeof loadedConfig === 'function'
          ? loadedConfig
          : loadedConfig && typeof loadedConfig.default === 'function'
          ? loadedConfig.default
          : null;
      if (!configModule) {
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
} else if (command === BatfishCommand.Build) {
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
if (command === BatfishCommand.Start && cli.flags.include) {
  config.includePages = ([] as string[]).concat(cli.flags.include);
}
if (cli.flags.clear === false) {
  config.clearOutputDirectory = false;
}
if (command === BatfishCommand.Start && cli.flags.browsers) {
  config.devBrowserslist =
    cli.flags.browsers === 'false' ? false : cli.flags.browsers;
}

const projectDirectory = path.dirname(configPath);

(async () => {
  if (command === BatfishCommand.WriteBabelrc) {
    const writeBabelrc = require(commandPaths[command]);
    await writeBabelrc(config, {
      projectDirectory,
      outputDirectory: cli.flags.dir,
      target: cli.flags.target
    });
    return;
  }

  const executeCommand = require(commandPaths[command]);
  const emitter: BatfishEventEmitter = executeCommand(config, projectDirectory);
  // Setting process.title is relatively expensive on macOS. Only do it for
  // interactive runs, where the title in process listings is actually seen.
  if (process.stdout.isTTY) {
    setImmediate(() => {
      process.title = 'batfish';
    });
  }
  const createProgressReporter = require('@israyyo/batfish-core/progress');
  const progress = createProgressReporter({
    enabled:
      (command === BatfishCommand.Build || command === BatfishCommand.Start) &&
      Boolean(process.stdout.isTTY) &&
      process.env.TERM !== 'dumb' &&
      !process.env.CI
  });
  emitter.on(BatfishEvent.Progress, (update: BatfishProgress) => {
    progress.update(update);
  });
  emitter.on(BatfishEvent.Notification, (message: string) => {
    progress.log(() => {
      batfishLog.log(message);
    });
  });
  emitter.on(BatfishEvent.Error, (error: unknown) => {
    progress.stop();
    const getLoggableErrorMessage = require('@israyyo/batfish-core/get-loggable-error-message');
    const renderPrettyErrorStack = require('@israyyo/batfish-core/render-pretty-error-stack');
    const niceMessage = getLoggableErrorMessage(error);
    if (niceMessage) {
      batfishLog.error(niceMessage);
    } else {
      batfishLog.error(renderPrettyErrorStack(error));
    }
    if (command !== BatfishCommand.Start) {
      process.exit(1);
    }
  });
})();
