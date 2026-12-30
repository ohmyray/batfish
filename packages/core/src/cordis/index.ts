import EventEmitter from 'events';
import { Context, type Component } from 'cordis';
import constants from '../shared/constants';
import {
  getSitePluginComponent,
  getSitePluginName,
  isPluginEntry,
  normalizeSitePlugins
} from '../config/site-plugins';
import { BatfishCommand } from '@israyyo/batfish-types';
import type {
  BatfishApp,
  BatfishAppOptions,
  BatfishCommandEmitter,
  BatfishEventEmitter,
  BatfishValidationOptions,
  BatfishConfigInput
} from '@israyyo/batfish-types';
import BatfishConfigService from './services/config';
import BatfishPlugins from './services/plugins';
import BatfishReporter from './services/reporter';
import BatfishWorkspace from './services/workspace';
import BatfishRspackBridge from './services/rspack';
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

export { BatfishCommand };

const coreServices = [
  BatfishReporter,
  BatfishPlugins,
  BatfishWorkspace,
  BatfishRspackBridge,
  BatfishWebpack,
  BatfishStylesheets,
  BatfishAssets,
  BatfishHtml,
  BatfishServer,
  BatfishWatcher,
  BatfishBabelrc
];

const commandPlugins: Record<BatfishCommand, Component> = {
  [BatfishCommand.Build]: buildPlugin,
  [BatfishCommand.Start]: startPlugin,
  [BatfishCommand.ServeStatic]: serveStaticPlugin,
  [BatfishCommand.WriteBabelrc]: writeBabelrcPlugin
};

async function loadCoreServices(ctx: Context): Promise<void> {
  // Load services in dependency tiers derived from static `inject` metadata,
  // then mount each tier through Cordis. Registration order therefore does not
  // depend on the coreServices array order.
  let remaining = coreServices.slice();
  while (remaining.length > 0) {
    const ready = remaining.filter((ServiceClass) => {
      const inject = (ServiceClass as any).inject;
      const dependencies = Array.isArray(inject)
        ? inject
        : inject
        ? Object.keys(inject)
        : [];
      return dependencies.every((name: string) => ctx.get(name) !== undefined);
    });
    if (ready.length === 0) {
      throw new Error('Unable to resolve Batfish core service dependencies');
    }
    await Promise.all(
      ready.map((ServiceClass) => ctx.use(ServiceClass as any))
    );
    remaining = remaining.filter(
      (ServiceClass) => !ready.includes(ServiceClass)
    );
  }
}

function prepareCommandConfig(
  command: BatfishCommand | undefined,
  rawConfig: BatfishConfigInput | undefined,
  validationOptions: BatfishValidationOptions | undefined
): {
  rawConfig: BatfishConfigInput;
  validationOptions?: BatfishValidationOptions;
} {
  if (command === BatfishCommand.Build) {
    return {
      rawConfig: Object.assign({ production: true }, rawConfig),
      validationOptions
    };
  }
  if (command === BatfishCommand.WriteBabelrc) {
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

/**
 * Create a Batfish Cordis application directly.
 *
 * The returned app exposes the root Cordis `ctx`, the legacy `emitter`, the
 * validated `configService`, a `ready` promise that resolves after services,
 * user plugins, and the command plugin are ready, and `dispose()`. Configured
 * and programmatic plugins are mounted through the `batfishPlugins` service,
 * which tracks their Cordis fibers and supports `update`, `restart`, and
 * `dispose` at runtime.
 *
 * Use this API when you want to compose Cordis plugins, subscribe to typed
 * lifecycle events, or manage the lifecycle of a development server
 * programmatically. Command helpers such as `start()` and `build()` return an
 * emitter whose `app`, `ctx`, and `dispose()` properties expose the same Cordis
 * application.
 *
 * @param options - Command, configuration input, plugins, and command options for the application.
 * @returns {BatfishApp} A Cordis application handle with Batfish services and lifecycle helpers.
 * @example
 * ```ts
 * import batfish from '@israyyo/batfish';
 *
 * const app = batfish.createApp({
 *   command: 'build',
 *   rawConfig: { production: true },
 *   plugins: [
 *     {
 *       name: 'log-config',
 *       inject: ['batfishConfig'],
 *       apply(ctx) {
 *         console.log(ctx.batfishConfig.outputDirectory);
 *       }
 *     }
 *   ]
 * });
 * await app.ready;
 * await app.dispose();
 * ```
 */
export function createApp(options: BatfishAppOptions): BatfishApp {
  const command = options.command as BatfishCommand | undefined;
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
    validationOptions: prepared.validationOptions,
    command
  });

  const start = async () => {
    // Load services in dependency tiers derived from static `inject` metadata,
    // so registration order does not depend on the coreServices array order.
    await loadCoreServices(ctx);
    const plugins = [
      ...(configService.config.plugins || []),
      ...(options.plugins ? normalizeSitePlugins(options.plugins) : [])
    ];
    for (const entry of plugins) {
      const component = getSitePluginComponent(entry);
      const name = getSitePluginName(entry);
      const named = name
        ? (configService.config.plugins as any)?.[name]
        : undefined;
      const config = isPluginEntry(entry) ? entry.config : named?.config;
      let mounted: any = entry;
      if (name || config !== undefined) {
        mounted = { name: name || undefined, plugin: component, config };
      }
      await ctx.batfishPlugins.use(mounted);
    }
    if (command) {
      await ctx.batfishPlugins.use({
        plugin: commandPlugins[command],
        config: options.commandOptions
      });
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
    ctx: ctx as BatfishApp['ctx'],
    emitter,
    configService,
    ready,
    dispose: () => ctx.fiber.dispose()
  };
}

function linkEmitterToApp(
  emitter: BatfishEventEmitter,
  app: BatfishApp
): BatfishCommandEmitter {
  const commandEmitter = emitter as BatfishCommandEmitter;
  Object.defineProperty(commandEmitter, 'app', {
    value: app,
    enumerable: true,
    configurable: true
  });
  Object.defineProperty(commandEmitter, 'ctx', {
    get: () => app.ctx,
    enumerable: false,
    configurable: true
  });
  commandEmitter.dispose = () => app.dispose();
  return commandEmitter;
}

/**
 * Create a command emitter linked to a backing Cordis application.
 *
 * Errors thrown while creating the application are emitted as an `error`
 * event on the returned emitter instead of being thrown synchronously, giving
 * callers a chance to attach listeners first.
 *
 * @param options - Command, configuration input, plugins, and command options for the application.
 * @returns {BatfishCommandEmitter} A legacy EventEmitter augmented with `app`, `ctx`, and `dispose()`.
 * @example
 * ```ts
 * import { createCommandEmitter } from '@israyyo/batfish';
 *
 * const emitter = createCommandEmitter({
 *   command: 'build',
 *   rawConfig: {}
 * });
 * emitter.on('done', () => console.log('Build complete'));
 * ```
 */
export function createCommandEmitter(
  options: BatfishAppOptions
): BatfishCommandEmitter {
  try {
    const app = createApp(options);
    return linkEmitterToApp(app.emitter, app);
  } catch (error) {
    const emitter = new EventEmitter() as BatfishCommandEmitter;
    // setImmediate allows callers to attach listeners before the error fires.
    setImmediate(() => {
      emitter.emit(constants.EVENT_ERROR, error);
    });
    return emitter;
  }
}

/** @internal Backwards-compatible alias for `createApp`. */
export { createApp as createBatfishApp };

export {
  BatfishConfigService,
  BatfishPlugins,
  BatfishReporter,
  BatfishWorkspace,
  BatfishRspackBridge,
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
