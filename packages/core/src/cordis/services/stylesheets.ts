import { Context, Service } from 'cordis';
import { createLazyModule } from '../helpers/lazy';
import {
  createWatcherOptions,
  registerWatcherCleanup
} from '../helpers/watch-events';
import type {
  BatfishConfig,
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
    outputDirectory?: string,
    cache?: Map<string, any>
  ): Promise<string | undefined> {
    this.serviceContext.emit('batfish/css/before', config);
    const compile = await loadCompileStylesheets();
    let result: string | undefined;
    if (arguments.length <= 1) {
      result = await compile(config);
    } else if (arguments.length === 2) {
      result = await compile(config, outputDirectory);
    } else {
      result = await compile(config, outputDirectory, cache);
    }
    this.serviceContext.emit('batfish/css/after', result, config);
    return result;
  }

  async watch(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined> {
    const watch = await loadWatchCss();
    const stop = watch(
      config,
      createWatcherOptions(this.serviceContext, options),
      {
        compile: (
          watchConfig: BatfishConfig,
          outputDirectory?: string,
          cache?: Map<string, any>
        ) => this.compile(watchConfig, outputDirectory, cache)
      }
    );
    return registerWatcherCleanup(this.serviceContext, stop);
  }
}
