'use strict';

import { Context, Service } from 'cordis';
import { createLazyModule } from './lazy';
import type {
  BatfishConfig,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

const loadNonPageFiles = createLazyModule<any>(
  () => import('../../build/non-page-files')
);

export default class BatfishAssets extends Service {
  constructor(ctx: Context) {
    super(ctx, 'batfishAssets');
  }

  async copy(config: BatfishConfig): Promise<void> {
    const nonPageFiles = await loadNonPageFiles();
    return nonPageFiles.copy(config);
  }

  async watch(
    config: BatfishConfig,
    options: BatfishWatcherOptions
  ): Promise<(() => void) | undefined> {
    const nonPageFiles = await loadNonPageFiles();
    return nonPageFiles.watch(config, options);
  }
}
