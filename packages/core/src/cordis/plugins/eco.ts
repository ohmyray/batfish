import { Service } from 'cordis';
import type { Context } from 'cordis';
import type { BatfishConfig, BatfishEcoContract } from '@israyyo/batfish-types';

/**
 * Built-in eco plugin. Owns optional site ecosystem outputs such as the
 * sitemap; generation is delegated to the output service and the resulting
 * asset is recorded in the asset registry.
 */
export default class EcoPlugin extends Service implements BatfishEcoContract {
  static inject = [
    'batfishConfig',
    'batfishOutput',
    'batfishAssetRegistry',
    'batfishEvents'
  ];

  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishEco');
    this.serviceContext = ctx;
  }

  async generateSitemap(config: BatfishConfig): Promise<void> {
    const { batfishEvents, batfishOutput, batfishAssetRegistry } =
      this.serviceContext;
    await batfishEvents.emit('batfish/eco/before', config);
    try {
      await batfishOutput.generateSitemap(config);
      batfishAssetRegistry.register({
        kind: 'sitemap',
        source: 'batfishOutput',
        path: 'sitemap.xml'
      });
    } finally {
      await batfishEvents.emit('batfish/eco/after', config);
    }
  }
}
