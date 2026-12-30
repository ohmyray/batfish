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
  static inject = ['batfishReporter'];
  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishWatcher');
    this.serviceContext = ctx;
  }

  async watchWebpack(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined> {
    const watch = await loadWatchWebpack();
    const stop = watch(
      config,
      createWatcherOptions(this.serviceContext, options)
    );
    return registerWatcherCleanup(this.serviceContext, stop);
  }

  async watchCss(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined> {
    const watch = await loadWatchCss();
    const stop = watch(
      config,
      createWatcherOptions(this.serviceContext, options)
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
