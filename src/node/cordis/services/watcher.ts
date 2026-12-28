'use strict';

import { Context, Service } from 'cordis';
import { createLazyModule } from './lazy';

const loadWatchWebpack = createLazyModule<any>(
  () => import('../../watch-webpack')
);
const loadWatchCss = createLazyModule<any>(() => import('../../watch-css'));
const loadNonPageFiles = createLazyModule<any>(
  () => import('../../non-page-files')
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
