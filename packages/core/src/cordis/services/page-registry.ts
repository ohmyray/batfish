import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishConfig,
  BatfishPageData,
  BatfishPageDiscoveryOptions,
  BatfishPageDiscoveryStrategy,
  BatfishPageRegistryContract
} from '@israyyo/batfish-types';

/**
 * Registry for page discovery strategies.
 *
 * Strategies run in registration order and merge their page maps. A later
 * strategy can add pages or override a page returned by an earlier strategy;
 * removing a strategy restores the result of the remaining strategies.
 */
export default class BatfishPageRegistry
  extends Service
  implements BatfishPageRegistryContract
{
  private readonly strategies = new Map<string, BatfishPageDiscoveryStrategy>();

  constructor(ctx: Context) {
    super(ctx, 'batfishPages');
  }

  registerStrategy(
    name: string,
    strategy: BatfishPageDiscoveryStrategy
  ): () => void {
    if (!name || typeof name !== 'string') {
      throw new TypeError(
        'Page discovery strategy name must be a non-empty string'
      );
    }
    if (typeof strategy !== 'function') {
      throw new TypeError(
        `Page discovery strategy "${name}" must be a function`
      );
    }
    this.strategies.set(name, strategy);
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      if (this.strategies.get(name) === strategy) {
        this.strategies.delete(name);
      }
    };
  }

  listStrategies(): string[] {
    return Array.from(this.strategies.keys());
  }

  async discover(
    config: BatfishConfig,
    options: BatfishPageDiscoveryOptions = {}
  ): Promise<Record<string, BatfishPageData>> {
    const pagesData: Record<string, BatfishPageData> = {};
    for (const strategy of this.strategies.values()) {
      const discovered = await strategy(config, options);
      if (discovered) {
        Object.assign(pagesData, discovered);
      }
    }
    return pagesData;
  }
}
