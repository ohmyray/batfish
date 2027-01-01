import { Context, Service } from 'cordis';
import {
  rspack,
  HtmlRspackPlugin,
  lazyCompilationMiddleware as rspackLazyCompilationMiddleware
} from '@rspack/core';
import type {
  BatfishCompilerStats,
  BatfishRspackContract,
  BatfishRspackTapHandle,
  BatfishRspackTapOptions,
  BatfishRspackWatchHandle
} from '@israyyo/batfish-types';
import createWebpackStatsError from '../../webpack/utils/create-webpack-stats-error';
import wrapError from '../../shared/errors/wrap-error';
import errorTypes from '../../shared/errors/error-types';

export type RspackApi = typeof rspack;

/** Explicitly annotated so declaration emit does not infer an unnameable type. */
export const rspackApi: RspackApi = rspack;

function removeTap(
  hook: any,
  name: string,
  fn: (...args: any[]) => any
): boolean {
  if (!hook || !Array.isArray(hook.taps)) return false;
  const index = hook.taps.findIndex(
    (tap: any) => tap && tap.name === name && tap.fn === fn
  );
  if (index === -1) return false;
  hook.taps.splice(index, 1);
  if (Object.prototype.hasOwnProperty.call(hook, '_allStageTaps')) {
    hook._allStageTaps = undefined;
  }
  return true;
}

function makeHandle(
  hook: any,
  name: string,
  fn: (...args: any[]) => any
): BatfishRspackTapHandle {
  let active = true;
  return {
    get active() {
      return active;
    },
    get hookTapCount() {
      return Array.isArray(hook?.taps) ? hook.taps.length : 0;
    },
    dispose() {
      if (!active) return false;
      const removed = removeTap(hook, name, fn);
      active = false;
      return removed;
    }
  };
}

function tapHook(
  hook: any,
  options: BatfishRspackTapOptions
): BatfishRspackTapHandle {
  if (!hook) {
    throw new Error('Cannot tap a missing Rspack compiler hook');
  }
  const type = options.type || 'tap';
  const tapFn: any = (hook as any)[type];
  if (typeof tapFn !== 'function') {
    throw new Error(`Rspack hook does not support ${type}`);
  }
  if (options.stage !== undefined || options.before !== undefined) {
    tapFn.call(
      hook,
      {
        name: options.name,
        stage: options.stage,
        before: options.before
      },
      options.fn
    );
  } else {
    tapFn.call(hook, options.name, options.fn);
  }
  return makeHandle(hook, options.name, options.fn);
}

function tapCompilerHookWithOwner(
  compiler: any,
  hookName: string,
  options: BatfishRspackTapOptions,
  owner?: Context
): BatfishRspackTapHandle {
  const hook = compiler?.hooks?.[hookName];
  const handle = tapHook(hook, options);
  const effectContext = owner || options.effectContext;
  if (effectContext) {
    effectContext.effect(() => () => {
      handle.dispose();
    });
  }
  return handle;
}

function createWatch(
  config: any,
  watchOptions: any,
  handler: (error: any, stats: any) => void
): BatfishRspackWatchHandle {
  const compiler: any = rspack(config as any);
  let watching: any;
  try {
    watching = compiler.watch(watchOptions, handler);
  } catch (error) {
    try {
      compiler.close?.(() => {});
    } catch {
      // Ignore cleanup failures while reporting the watch initialization error.
    }
    throw error;
  }
  let closed = false;
  return {
    compiler,
    close() {
      if (closed) return;
      closed = true;
      if (watching && typeof watching.close === 'function') {
        watching.close();
      }
    }
  };
}

/**
 * Service bridging all Rspack API access for Batfish and plugins.
 *
 * Plugins never touch `@rspack/core` directly: they use semantic helpers and
 * compiler hook taps whose lifecycle is attached to a Cordis effect owner.
 */
export default class BatfishRspackBridge
  extends Service
  implements BatfishRspackContract
{
  static inject: string[] = [];

  private readonly ownerContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishRspack');
    this.ownerContext = ctx;
  }

  static createCompiler(config: any): any {
    return rspack(config as any);
  }

  createCompiler(config: any): any {
    return BatfishRspackBridge.createCompiler(config);
  }

  static watch(
    config: any,
    watchOptions: any,
    handler: (error: any, stats: any) => void
  ): BatfishRspackWatchHandle {
    return createWatch(config, watchOptions, handler);
  }

  static tapCompilerHook(
    compiler: any,
    hookName: string,
    options: BatfishRspackTapOptions,
    owner?: Context
  ): BatfishRspackTapHandle {
    return tapCompilerHookWithOwner(compiler, hookName, options, owner);
  }

  static compile(
    webpackConfig: Record<string, any>
  ): Promise<BatfishCompilerStats> {
    return new Promise<BatfishCompilerStats>(
      (resolve: any, reject: (reason?: any) => void) => {
        let compiler: any;
        try {
          compiler = rspack(webpackConfig as any);
        } catch (initializationError) {
          return reject(
            wrapError(initializationError, errorTypes.WebpackFatalError)
          );
        }
        compiler.run((fatalError: any, stats: any) => {
          const finish = () => {
            if (fatalError) {
              return reject(
                wrapError(fatalError, errorTypes.WebpackFatalError)
              );
            }
            if (stats.hasErrors()) {
              return reject(createWebpackStatsError(stats));
            }
            resolve(stats);
          };
          if (typeof compiler.close === 'function') {
            compiler.close((closeError: any) => {
              if (closeError) {
                return reject(
                  wrapError(closeError, errorTypes.WebpackFatalError)
                );
              }
              finish();
            });
          } else {
            finish();
          }
        });
      }
    );
  }

  compile(webpackConfig: Record<string, any>): Promise<BatfishCompilerStats> {
    return BatfishRspackBridge.compile(webpackConfig);
  }

  watch(
    config: any,
    watchOptions: any,
    handler: (error: any, stats: any) => void
  ): BatfishRspackWatchHandle {
    return createWatch(config, watchOptions, handler);
  }

  static definePlugin(options: any): any {
    return new rspack.DefinePlugin(options);
  }

  definePlugin(options: any): any {
    return BatfishRspackBridge.definePlugin(options);
  }

  static limitChunkCountPlugin(options: any): any {
    return new rspack.optimize.LimitChunkCountPlugin(options as any);
  }

  limitChunkCountPlugin(options: any): any {
    return BatfishRspackBridge.limitChunkCountPlugin(options);
  }

  static normalModuleReplacementPlugin(match: any, replacement: any): any {
    return new rspack.NormalModuleReplacementPlugin(match, replacement);
  }

  normalModuleReplacementPlugin(match: any, replacement: any): any {
    return BatfishRspackBridge.normalModuleReplacementPlugin(
      match,
      replacement
    );
  }

  static htmlPlugin(options: any): any {
    return new HtmlRspackPlugin(options);
  }

  htmlPlugin(options: any): any {
    return BatfishRspackBridge.htmlPlugin(options);
  }

  static hotModuleReplacementPlugin(): any {
    return new rspack.HotModuleReplacementPlugin();
  }

  hotModuleReplacementPlugin(): any {
    return BatfishRspackBridge.hotModuleReplacementPlugin();
  }

  static lazyCompilationMiddleware(compiler: any): any {
    return rspackLazyCompilationMiddleware(compiler);
  }

  lazyCompilationMiddleware(compiler: any): any {
    return BatfishRspackBridge.lazyCompilationMiddleware(compiler);
  }

  static tapCompilerHookWithOwner(
    compiler: any,
    hookName: string,
    options: BatfishRspackTapOptions,
    owner?: Context
  ): BatfishRspackTapHandle {
    return tapCompilerHookWithOwner(compiler, hookName, options, owner);
  }

  tapCompilerHook(
    compiler: any,
    hookName: string,
    options: BatfishRspackTapOptions
  ): BatfishRspackTapHandle {
    return tapCompilerHookWithOwner(
      compiler,
      hookName,
      options,
      options.effectContext || this.ownerContext
    );
  }

  getCompilerHookTapCount(compiler: any, hookName: string): number {
    const hook = compiler?.hooks?.[hookName];
    return hook && Array.isArray(hook.taps) ? hook.taps.length : 0;
  }
}
