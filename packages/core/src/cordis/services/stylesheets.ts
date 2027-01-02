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

const loadCompileStylesheets = createLazyModule<any>(
  () => import('../../build/css/compile-stylesheets')
);
const loadWatchCss = createLazyModule<any>(
  () => import('../../watch/watch-css')
);

export default class BatfishStylesheets extends Service {
  static inject = ['batfishReporter'];
  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishStylesheets');
    this.serviceContext = ctx;
  }

  async compile(
    config: BatfishConfig,
    outDir?: string,
    cache?: Map<string, any>
  ): Promise<string | undefined> {
    this.serviceContext.emit('batfish/css/before', config);
    const compile = await loadCompileStylesheets();
    let result: string | undefined;
    if (arguments.length <= 1) {
      result = await compile(config);
    } else if (arguments.length === 2) {
      result = await compile(config, outDir);
    } else {
      result = await compile(config, outDir, cache);
    }
    this.serviceContext.emit('batfish/css/after', result, config);
    return result;
  }

  async watch(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined> {
    const watch = await loadWatchCss();
    const hmr = this.serviceContext.get('batfishHmr') as
      | BatfishHmrContract
      | undefined;
    const dependencies: any = {
      compile: (
        watchConfig: BatfishConfig,
        outDir?: string,
        cache?: Map<string, any>
      ) => this.compile(watchConfig, outDir, cache)
    };
    if (hmr && typeof hmr.handleStyleErrors === 'function') {
      dependencies.handleStyleErrors = (errors: BatfishDevCompileError[]) =>
        hmr.handleStyleErrors(errors);
    }
    const stop = watch(
      config,
      createWatcherOptions(this.serviceContext, options),
      dependencies
    );
    return registerWatcherCleanup(this.serviceContext, stop);
  }
}
