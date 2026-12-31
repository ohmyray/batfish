import EventEmitter from 'events';
import constants from '../shared/constants';
import { resolveCommand } from './command-registry';
import { createRuntime } from './kernel';
import { BatfishCommand } from '@israyyo/batfish-types';
import type {
  BatfishApp,
  BatfishAppOptions,
  BatfishCommandEmitter,
  BatfishEventEmitter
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
import BatfishPageRegistry from './services/page-registry';
import BatfishAssetRegistry from './services/asset-registry';
import BatfishEventBus from './services/event-bus';
import BatfishBuildCache from './services/build-cache';
import BatfishBuildOrchestrator from './plugins/build-orchestrator';
import BatfishOutput from './plugins/output';
import RenderPlugin from './plugins/render';
import OptimizePlugin from './plugins/optimize';
import EcoPlugin from './plugins/eco';
import PerformancePlugin from './plugins/performance';
import HMRBridge from './plugins/hmr-bridge';
import DevServerPlugin from './plugins/dev-server';
import ContentPlugin from './plugins/content';
import buildPlugin from './plugins/build';
import startPlugin from './plugins/start';
import serveStaticPlugin from './plugins/serve-static';
import writeBabelrcPlugin from './plugins/write-babelrc';

export { BatfishCommand, createRuntime };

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
  const resolved = resolveCommand(
    command,
    options.rawConfig,
    options.validationOptions
  );
  const runtime = createRuntime({
    rawConfig: resolved.rawConfig,
    projectDirectory: options.projectDirectory,
    validationOptions: resolved.validationOptions,
    command,
    plugins: options.plugins,
    builtinPlugins: resolved.builtinPlugins,
    commandPlugin: resolved.commandPlugin
      ? {
          plugin: resolved.commandPlugin,
          config: options.commandOptions
        }
      : undefined
  });
  const { ctx, configService } = runtime;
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

  const ready = runtime.start().catch((error) => {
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
  BatfishPageRegistry,
  BatfishAssetRegistry,
  BatfishEventBus,
  BatfishBuildCache,
  BatfishBuildOrchestrator,
  BatfishOutput,
  RenderPlugin,
  OptimizePlugin,
  EcoPlugin,
  PerformancePlugin,
  HMRBridge,
  DevServerPlugin,
  ContentPlugin,
  buildPlugin,
  startPlugin,
  serveStaticPlugin,
  writeBabelrcPlugin
};
