import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishOutputAsset,
  BatfishOutputAssetKind,
  BatfishAssetRegistryContract
} from '@israyyo/batfish-types';

/**
 * Registry for assets produced by a build.
 *
 * Paths are stored relative to the output directory with forward slashes.
 * Registrations are owned by the caller's effect and can be removed with the
 * returned disposer; a new build clears the registry through
 * `batfish/build/before`, and service disposal clears it again.
 */
export default class BatfishAssetRegistry
  extends Service
  implements BatfishAssetRegistryContract
{
  private readonly assets = new Map<symbol, BatfishOutputAsset>();

  constructor(ctx: Context) {
    super(ctx, 'batfishAssetRegistry');
    ctx.effect(() => {
      const off = ctx.on('batfish/build/before', () => {
        this.clear();
      });
      return () => {
        off();
        this.clear();
      };
    });
  }

  register(asset: BatfishOutputAsset): () => void {
    if (!asset || typeof asset.path !== 'string' || !asset.path) {
      throw new TypeError('Asset path must be a non-empty string');
    }
    if (!asset.kind) {
      throw new TypeError('Asset kind must be a non-empty string');
    }
    const key = Symbol('batfish-output-asset');
    this.assets.set(key, {
      ...asset,
      path: asset.path.replace(/\\/g, '/')
    });
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      this.assets.delete(key);
    };
  }

  list(kind?: BatfishOutputAssetKind): BatfishOutputAsset[] {
    const result: BatfishOutputAsset[] = [];
    for (const asset of this.assets.values()) {
      if (!kind || asset.kind === kind) {
        result.push({ ...asset });
      }
    }
    return result;
  }

  clear(): void {
    this.assets.clear();
  }
}
