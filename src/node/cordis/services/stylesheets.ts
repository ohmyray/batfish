'use strict';

import { Context, Service } from 'cordis';
import { createLazyModule } from './lazy';

const loadCompileStylesheets = createLazyModule<any>(
  () => import('../../compile-stylesheets')
);
const loadWatchCss = createLazyModule<any>(() => import('../../watch-css'));

export default class BatfishStylesheets extends Service {
  constructor(ctx: Context) {
    super(ctx, 'batfishStylesheets');
  }

  async compile(
    config: BatfishConfig,
    outputDirectory?: string,
    cache?: Map<string, any>
  ): Promise<string | undefined> {
    const compile = await loadCompileStylesheets();
    if (arguments.length <= 1) {
      return compile(config);
    }
    if (arguments.length === 2) {
      return compile(config, outputDirectory);
    }
    return compile(config, outputDirectory, cache);
  }

  async watch(
    config: BatfishConfig,
    options: BatfishWatcherOptions
  ): Promise<(() => void) | undefined> {
    const watch = await loadWatchCss();
    return watch(config, options);
  }
}
