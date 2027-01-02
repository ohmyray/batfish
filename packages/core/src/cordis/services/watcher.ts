import { Context, Service } from 'cordis';
import { createLazyModule } from '../helpers/lazy';
import {
  createWatcherOptions,
  registerWatcherCleanup
} from '../helpers/watch-events';
import type {
  BatfishConfig,
  BatfishDevCompileError,
  BatfishHmrContract,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

const loadWatchWebpack = createLazyModule<any>(
  () => import('../../watch/watch-webpack')
);
const loadWatchCss = createLazyModule<any>(
  () => import('../../watch/watch-css')
);
const loadNonPageFiles = createLazyModule<any>(
  () => import('../../build/output/non-page-files')
);

export default class BatfishWatcher extends Service {
  static inject = [
    'batfishReporter',
    'batfishWebpack',
    'batfishRspack',
    'batfishContent'
  ];
  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishWatcher');
    this.serviceContext = ctx;
  }

  async watchWebpack(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined> {
    const ctx = this.serviceContext;
    const watch = await loadWatchWebpack();
    const hmr = ctx.get('batfishHmr') as BatfishHmrContract | undefined;
    const dependencies: any = {
      createClientConfig: (cfg: BatfishConfig, configOptions: any) =>
        ctx.batfishWebpack.createClientConfig(cfg, configOptions),
      watch: (cfg: any, watchOptions: any, handler: any) =>
        ctx.batfishRspack.watch(cfg, watchOptions, handler),
      htmlPlugin: (pluginOptions: any) =>
        ctx.batfishRspack.htmlPlugin(pluginOptions),
      watchContext: (cfg: BatfishConfig, contextOptions: any) =>
        ctx.batfishContent.watchContext(cfg, contextOptions),
      onCompiler: (compiler: any) => {
        if (hmr && typeof hmr.attachCompiler === 'function') {
          hmr.attachCompiler(compiler);
        }
      }
    };
    if (hmr) {
      dependencies.handleCompilation = (
        cfg: BatfishConfig,
        stats: any,
        shouldNotify: boolean
      ) => hmr.handleCompilation(cfg, stats, shouldNotify);
      if (typeof hmr.handleCompilationError === 'function') {
        dependencies.handleCompilationError = (
          cfg: BatfishConfig,
          stats: any
        ) => hmr.handleCompilationError(cfg, stats);
      }
    }
    const stop = watch(
      config,
      createWatcherOptions(ctx, options),
      dependencies
    );
    return registerWatcherCleanup(ctx, stop);
  }

  async watchCss(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined> {
    const watch = await loadWatchCss();
    const hmr = this.serviceContext.get('batfishHmr') as
      | BatfishHmrContract
      | undefined;
    const dependencies =
      hmr && typeof hmr.handleStyleErrors === 'function'
        ? {
            handleStyleErrors: (errors: BatfishDevCompileError[]) =>
              hmr.handleStyleErrors(errors)
          }
        : undefined;
    const stop = watch(
      config,
      createWatcherOptions(this.serviceContext, options),
      dependencies
    );
    return registerWatcherCleanup(this.serviceContext, stop);
  }

  async watchNonPageFiles(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined> {
    const nonPageFiles = await loadNonPageFiles();
    const stop = nonPageFiles.watch(
      config,
      createWatcherOptions(this.serviceContext, options)
    );
    return registerWatcherCleanup(this.serviceContext, stop);
  }
}
