'use strict';

import { Context, Service } from 'cordis';
import { createLazyModule } from './lazy';

const loadClientConfig = createLazyModule<any>(
  () => import('../../create-webpack-config-client')
);
const loadStaticConfig = createLazyModule<any>(
  () => import('../../create-webpack-config-static')
);
const loadCompile = createLazyModule<any>(
  () => import('../../webpack-compile-promise')
);
const loadWriteStats = createLazyModule<any>(
  () => import('../../write-webpack-stats')
);

export default class BatfishWebpack extends Service {
  constructor(ctx: Context) {
    super(ctx, 'batfishWebpack');
  }

  async createClientConfig(config: any, options?: any): Promise<any> {
    const createConfig = await loadClientConfig();
    return arguments.length > 1
      ? createConfig(config, options)
      : createConfig(config);
  }

  async createStaticConfig(config: any): Promise<any> {
    const createConfig = await loadStaticConfig();
    return createConfig(config);
  }

  async compile(config: any): Promise<BatfishCompilerStats> {
    const compile = await loadCompile();
    return compile(config);
  }

  async writeStats(outputDirectory: string, stats: any): Promise<void> {
    const writeStats = await loadWriteStats();
    return writeStats(outputDirectory, stats);
  }
}
