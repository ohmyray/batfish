'use strict';

import EventEmitter from 'events';
import { Context, type Component } from 'cordis';
import constants from '../constants';
import BatfishConfigService from './services/config';
import BatfishReporter from './services/reporter';
import BatfishWorkspace from './services/workspace';
import BatfishWebpack from './services/webpack';
import BatfishStylesheets from './services/stylesheets';
import BatfishAssets from './services/assets';
import BatfishHtml from './services/html';
import BatfishServer from './services/server';
import BatfishWatcher from './services/watcher';
import BatfishBabelrc from './services/babelrc';
import buildPlugin from './plugins/build';
import startPlugin from './plugins/start';
import serveStaticPlugin from './plugins/serve-static';
import writeBabelrcPlugin from './plugins/write-babelrc';
import './types';

export type BatfishCommand =
  | 'build'
  | 'start'
  | 'serve-static'
  | 'write-babelrc';

export interface BatfishPluginEntry {
  plugin: Component;
  config?: any;
}

export interface BatfishAppOptions {
  command?: BatfishCommand;
  rawConfig?: any;
  projectDirectory?: string;
  validationOptions?: BatfishOptions;
  commandOptions?: any;
  plugins?: Array<Component | BatfishPluginEntry>;
}

export interface BatfishApp {
  ctx: Context;
  emitter: EventEmitter;
  configService: BatfishConfigService;
  ready: Promise<void>;
  dispose(): Promise<void>;
}

const coreServices = [
  BatfishReporter,
  BatfishWorkspace,
  BatfishWebpack,
  BatfishStylesheets,
  BatfishAssets,
  BatfishHtml,
  BatfishServer,
  BatfishWatcher,
  BatfishBabelrc
];

const commandPlugins: Record<BatfishCommand, Component> = {
  build: buildPlugin,
  start: startPlugin,
  'serve-static': serveStaticPlugin,
  'write-babelrc': writeBabelrcPlugin
};

function isPluginEntry(entry: any): entry is BatfishPluginEntry {
  return Boolean(
    entry &&
      typeof entry === 'object' &&
      !('apply' in entry) &&
      !(entry instanceof Function) &&
      'plugin' in entry
  );
}

function prepareCommandConfig(
  command: BatfishCommand | undefined,
  rawConfig: any,
  validationOptions: BatfishOptions | undefined
): {
  rawConfig: any;
  validationOptions?: BatfishOptions;
} {
  if (command === 'build') {
    return {
      rawConfig: Object.assign({ production: true }, rawConfig),
      validationOptions
    };
  }
  if (command === 'write-babelrc') {
    return {
      rawConfig: Object.assign({ production: false }, rawConfig),
      validationOptions: Object.assign(
        { prepareTemporaryDirectory: false },
        validationOptions
      )
    };
  }
  return {
    rawConfig: rawConfig || {},
    validationOptions
  };
}

export function createBatfishApp(options: BatfishAppOptions): BatfishApp {
  const { command } = options;
  const prepared = prepareCommandConfig(
    command,
    options.rawConfig,
    options.validationOptions
  );
  const ctx = new Context();
  const emitter = new EventEmitter();
  const emitError = (error: unknown) => {
    emitter.emit(constants.EVENT_ERROR, error);
  };

  ctx.on('batfish/notification', (message) => {
    emitter.emit(constants.EVENT_NOTIFICATION, message);
  });
  ctx.on('batfish/progress', (update) => {
    emitter.emit(constants.EVENT_PROGRESS, update);
  });
  ctx.on('batfish/error', (error) => {
    emitError(error);
  });
  ctx.on('batfish/done', () => {
    emitter.emit(constants.EVENT_DONE);
  });

  const configService = new BatfishConfigService(ctx, {
    rawConfig: prepared.rawConfig,
    projectDirectory: options.projectDirectory,
    validationOptions: prepared.validationOptions
  });

  const start = async () => {
    for (const ServiceClass of coreServices) {
      await ctx.plugin(ServiceClass as any);
    }
    const plugins = [
      ...((configService.config.plugins as any[]) || []),
      ...(options.plugins || [])
    ];
    for (const entry of plugins) {
      if (isPluginEntry(entry)) {
        await ctx.plugin(entry.plugin as any, entry.config);
      } else {
        await ctx.plugin(entry as any);
      }
    }
    if (command) {
      await ctx.plugin(commandPlugins[command] as any, options.commandOptions);
    }
  };

  const ready = start().catch((error) => {
    emitError(error);
    throw error;
  });
  // Legacy emitters are event-driven; suppress unhandled rejections while
  // still allowing callers who await `ready` to observe failures.
  ready.catch(() => {});

  return {
    ctx,
    emitter,
    configService,
    ready,
    dispose: () => ctx.fiber.dispose()
  };
}

export function createCommandEmitter(options: BatfishAppOptions): EventEmitter {
  try {
    return createBatfishApp(options).emitter;
  } catch (error) {
    const emitter = new EventEmitter();
    // setImmediate allows callers to attach listeners before the error fires.
    setImmediate(() => {
      emitter.emit(constants.EVENT_ERROR, error);
    });
    return emitter;
  }
}

export {
  BatfishConfigService,
  BatfishReporter,
  BatfishWorkspace,
  BatfishWebpack,
  BatfishStylesheets,
  BatfishAssets,
  BatfishHtml,
  BatfishServer,
  BatfishWatcher,
  BatfishBabelrc,
  buildPlugin,
  startPlugin,
  serveStaticPlugin,
  writeBabelrcPlugin
};
