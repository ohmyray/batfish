#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as nodeModule from 'node:module';
import type {
  BatfishCommandEmitter,
  BatfishConfigInput,
  BatfishParsedCliArgs,
  BatfishProgress
} from '@israyyo/batfish-types';
import parseCli from './cli-parser';
import { resolveConfigPath } from './config-path';
import { openBrowser, resolveOpenUrl } from './open-browser';
import {
  DEV_SERVER_CHILD_ENV,
  DEV_SERVER_CONFIG_LOADED_MESSAGE,
  DEV_SERVER_READY_MESSAGE,
  exitWhenSupervisorDisconnects,
  startDevServerSupervisor
} from './dev-server-supervisor';

exitWhenSupervisorDisconnects();

// Enable Node's on-disk compile cache when available so repeated CLI runs
// don't re-compile the same dependency modules from source each time.
try {
  const enableCompileCache = (nodeModule as any).enableCompileCache;
  if (typeof enableCompileCache === 'function') {
    enableCompileCache();
  }
} catch (error) {}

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
  --host [host]    Hostname or IP address for the server. Without a value,
                   listens on all interfaces.
  -p, --port       Server port. Default: 8080.
  --strictPort     Fail instead of selecting another port if the
                   preferred port is already in use.
  --open [path]    Open the local URL in the default browser once
                   the development server is ready. With a path, open
                   that page under the site base path.
  -i, --include    Build only the specified page(s). Value
                   is a glob relative to the root of your site.
  --production     Build as though for production.
  --no-clear       Do not clear the destination directory.
  -b, --browsers   A comma-separated browsers string
                   specifying the browsers you want to support
                   during this dev build. Or "false" if you
                   want to support all your production browsers.

${chalk.bold(`${chalk.magenta('build')} options`)}
  -d, --debug      Build for debugging, not for production.
  --no-clear       Do not clear the destination directory.
  -s, --stats      Generate Rspack statistics.

${chalk.bold(`${chalk.magenta('serve-static')} options`)}
  -p, --port       Server port. Default: 8080.
  --strictPort     Fail instead of selecting another port if the
                   preferred port is already in use.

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
  Start on a specific host.
    ${chalk.cyan('batfish start --host 127.0.0.1')}
  Fail if port 8080 is already in use instead of choosing another port.
    ${chalk.cyan('batfish start --strictPort')}
  Open a specific page when starting.
    ${chalk.cyan('batfish start --open /about/')}
  Start but only build the /about pages.
    ${chalk.cyan('batfish start -i about/**')}
  Start but only build the /about/history page.
    ${chalk.cyan('batfish start --include about/history')}
  Start and build only for Chrome 60+.
    ${chalk.cyan('batfish start --browsers "Chrome >= 60"')}
`;
}

function formatHelp(chalk: any): string {
  const help = buildRawHelp(chalk)
    .replace(/^\n+|\n+$/g, '')
    .split('\n')
    .map((line: string) => (line.length ? `  ${line}` : ''))
    .join('\n');
  return `\n  ${description}\n\n${help}\n`;
}

function showHelp(code: number, chalk: any): never {
  console.log(formatHelp(chalk));
  process.exit(code);
}

function unwrapDefault<T = any>(module: any): T {
  return module && typeof module.default !== 'undefined'
    ? module.default
    : module;
}

const rawArgs = process.argv.slice(2);
if (rawArgs.length === 1 && rawArgs[0] === '--help') {
  const chalk = unwrapDefault(await import('chalk'));
  showHelp(0, chalk);
}
if (rawArgs.length === 1 && rawArgs[0] === '--version') {
  const packageJson = JSON.parse(
    fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')
  );
  console.log(packageJson.version);
  process.exit(0);
}

const chalk = unwrapDefault(await import('chalk'));
const { BatfishCommand, BatfishEvent } = await import('@israyyo/batfish-types');
const batfishLog = unwrapDefault(
  await import('@israyyo/batfish-core/batfish-log')
);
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
  showHelp(2, chalk);
}

const isDefaultConfigPath = cli.flags.config === undefined;
const configPath = resolveConfigPath(cli.flags.config, process.cwd());

if (
  command === BatfishCommand.Start &&
  process.env[DEV_SERVER_CHILD_ENV] !== '1'
) {
  let openedBrowserUrl: string | undefined;
  const openValue = cli.flags.open;
  const openRequested =
    openValue !== undefined &&
    openValue !== false &&
    openValue !== 'false' &&
    openValue !== '0';
  const openPath = openValue === 'true' ? '' : openValue;
  const supervisor = startDevServerSupervisor({
    configPath,
    binPath: process.argv[1],
    args: rawArgs,
    env: process.env,
    log: (message: string) => batfishLog.log(chalk.cyan(message)),
    onServerReady: openRequested
      ? (url: string) => {
          const targetUrl = resolveOpenUrl(url, openPath);
          if (targetUrl === openedBrowserUrl) return;
          openedBrowserUrl = targetUrl;
          openBrowser(targetUrl);
        }
      : undefined,
    onExit: (code: number | null) => {
      process.exit(code === null ? 1 : code);
    }
  });
  const shutdown = () => {
    void supervisor.stop().then(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  process.once('SIGHUP', shutdown);
  await new Promise<never>(() => {});
}

let config: BatfishConfigInput = {};
if (configPath) {
  try {
    if (fs.existsSync(configPath)) {
      const loadedConfig: any = await import(
        pathToFileURL(path.resolve(configPath)).href
      );
      const defaultExport = loadedConfig && loadedConfig.default;
      const configModule =
        typeof loadedConfig === 'function'
          ? loadedConfig
          : typeof defaultExport === 'function'
          ? defaultExport
          : defaultExport && typeof defaultExport.default === 'function'
          ? defaultExport.default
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

// Tell the supervising CLI process that this configuration loaded
// successfully. If this message never arrives before the child exits after a
// config-triggered restart, the supervisor keeps watching for a fixed config.
if (process.connected && typeof process.send === 'function') {
  process.send({ type: DEV_SERVER_CONFIG_LOADED_MESSAGE });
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
if (cli.flags.strictPort) {
  config.strictPort = true;
}
if (command === BatfishCommand.Start && cli.flags.host !== undefined) {
  config.host = cli.flags.host === '' ? '0.0.0.0' : cli.flags.host;
}
if (cli.flags.verbose) {
  config.verbose = cli.flags.verbose;
}
if (cli.flags.stats) {
  config.webpack = Object.assign({}, config.webpack, { stats: true });
}
if (command === BatfishCommand.Start && cli.flags.include) {
  const pages =
    config.pages && typeof config.pages === 'object' ? config.pages : {};
  config.pages = Object.assign({}, pages, {
    include: ([] as string[]).concat(cli.flags.include)
  });
}
if (cli.flags.clear === false) {
  config.emptyOutDir = false;
}
if (command === BatfishCommand.Start && cli.flags.browsers) {
  config.devBrowsers =
    cli.flags.browsers === 'false' ? false : cli.flags.browsers;
}

const projectDirectory = path.dirname(configPath);

(async () => {
  if (command === BatfishCommand.WriteBabelrc) {
    const writeBabelrc = unwrapDefault(await import(commandPaths[command]));
    await writeBabelrc(config, {
      projectDirectory,
      outDir: cli.flags.dir,
      target: cli.flags.target
    });
    return;
  }

  const executeCommand = unwrapDefault(await import(commandPaths[command]));
  const emitter: BatfishCommandEmitter = executeCommand(
    config,
    projectDirectory
  );
  let fatalStartupError = false;
  if (process.connected && typeof process.send === 'function' && emitter.ctx) {
    emitter.ctx.on('batfish/start/ready', (port: number) => {
      if (!process.connected || typeof process.send !== 'function') return;
      process.send({
        type: DEV_SERVER_READY_MESSAGE,
        port,
        base: typeof config.base === 'string' ? config.base : '',
        host: typeof config.host === 'string' ? config.host : undefined
      });
    });
  }
  if (command === BatfishCommand.Start && emitter.ctx) {
    // Startup failures such as a strict port conflict are fatal, unlike
    // recoverable compilation errors that keep the dev watcher running.
    emitter.ctx.on('batfish/start/error', () => {
      fatalStartupError = true;
    });
  }
  // Setting process.title is relatively expensive on macOS. Only do it for
  // interactive runs, where the title in process listings is actually seen.
  if (process.stdout.isTTY) {
    setImmediate(() => {
      process.title = 'batfish';
    });
  }
  const createProgressReporter = unwrapDefault(
    await import('@israyyo/batfish-core/progress')
  );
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
    void Promise.all([
      import('@israyyo/batfish-core/get-loggable-error-message'),
      import('@israyyo/batfish-core/render-pretty-error-stack')
    ]).then(([getMessageModule, renderStackModule]) => {
      const getLoggableErrorMessage = unwrapDefault(getMessageModule);
      const renderPrettyErrorStack = unwrapDefault(renderStackModule);
      const niceMessage = getLoggableErrorMessage(error);
      if (niceMessage) {
        batfishLog.error(niceMessage);
      } else {
        batfishLog.error(renderPrettyErrorStack(error));
      }
      if (command !== BatfishCommand.Start || fatalStartupError) {
        process.exit(1);
      }
    });
  });
})();
