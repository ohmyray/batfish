'use strict';

import type { Context } from 'cordis';
import type { BatfishWriteBabelrcOptions } from '@israyyo/batfish-types';

export type WriteBabelrcPluginConfig = BatfishWriteBabelrcOptions;

const writeBabelrcPlugin = {
  name: 'batfish-write-babelrc',
  inject: ['batfishConfig', 'batfishReporter', 'batfishBabelrc'],
  apply(ctx: Context, options: WriteBabelrcPluginConfig = {}): void {
    try {
      const filepath = ctx.batfishBabelrc.write(options);
      ctx.emit('batfish/write-babelrc', filepath);
      ctx.batfishReporter.done();
    } catch (error) {
      ctx.batfishReporter.error(error);
    }
  }
};

export default writeBabelrcPlugin;
