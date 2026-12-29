'use strict';

import { Context, Service } from 'cordis';
import { createLazyModule } from './lazy';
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
  () => import('../../build/non-page-files')
);

export default class BatfishWatcher extends Service {
  constructor(ctx: Context) {
    super(ctx, 'batfishWatcher');
  }

  async watchWebpack(
    config: BatfishConfig,
    options: BatfishWatcherOptions
  ): Promise<(() => void) | undefined> {
    const watch = await loadWatchWebpack();
    return watch(config, options);
  }

  async watchCss(
    config: BatfishConfig,
    options: BatfishWatcherOptions
  ): Promise<(() => void) | undefined> {
    const watch = await loadWatchCss();
    return watch(config, options);
  }

  async watchNonPageFiles(
    config: BatfishConfig,
    options: BatfishWatcherOptions
  ): Promise<(() => void) | undefined> {
    const nonPageFiles = await loadNonPageFiles();
    return nonPageFiles.watch(config, options);
  }
}
