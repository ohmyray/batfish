import { Context, Service } from 'cordis';
import { createLazyModule } from '../helpers/lazy';
import type {
  BatfishCompilerStats,
  BatfishConfig
} from '@israyyo/batfish-types';

const loadClientConfig = createLazyModule<any>(
  () => import('../../webpack/config/create-webpack-config-client')
);
const loadStaticConfig = createLazyModule<any>(
  () => import('../../webpack/config/create-webpack-config-static')
);
const loadCompile = createLazyModule<any>(
  () => import('../../webpack/utils/webpack-compile-promise')
);
const loadWriteStats = createLazyModule<any>(
  () => import('../../webpack/utils/write-webpack-stats')
);

export default class BatfishWebpack extends Service {
  static inject = ['batfishRspack', 'batfishContent', 'batfishFramework'];
  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishWebpack');
    this.serviceContext = ctx;
  }

  async createClientConfig(config: BatfishConfig, options?: any): Promise<any> {
    const createConfig = await loadClientConfig();
    const content = this.serviceContext.batfishContent;
    const framework = this.serviceContext.batfishFramework;
    const result =
      arguments.length > 1
        ? await createConfig(config, options, content, framework)
        : await createConfig(config, undefined, content, framework);
    this.serviceContext.emit('batfish/webpack/client-config', result, config);
    return result;
  }

  async createStaticConfig(config: BatfishConfig): Promise<any> {
    const createConfig = await loadStaticConfig();
    const result = await createConfig(
      config,
      this.serviceContext.batfishContent,
      this.serviceContext.batfishFramework
    );
    this.serviceContext.emit('batfish/webpack/static-config', result, config);
    return result;
  }

  async compile(config: any): Promise<BatfishCompilerStats> {
    const compile = await loadCompile();
    return compile(config);
  }

  async writeStats(outDir: string, stats: any): Promise<void> {
    const writeStats = await loadWriteStats();
    return writeStats(outDir, stats);
  }
}
