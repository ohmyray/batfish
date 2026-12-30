'use strict';

import { Context, Service } from 'cordis';
import { createLazyModule } from './lazy';
import { createWatcherOptions, registerWatcherCleanup } from './watch-events';
import type {
  BatfishConfig,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

const loadNonPageFiles = createLazyModule<any>(
  () => import('../../build/non-page-files')
);

export default class BatfishAssets extends Service {
  static inject = ['batfishReporter'];
  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishAssets');
    this.serviceContext = ctx;
  }

  async copy(config: BatfishConfig): Promise<void> {
    const nonPageFiles = await loadNonPageFiles();
    return nonPageFiles.copy(config);
  }

  async watch(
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
