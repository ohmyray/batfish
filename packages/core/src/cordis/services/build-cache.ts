import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishBuildCacheContract,
  BatfishBuildStateCheckInput,
  BatfishBuildStateCheckResult,
  BatfishBuildStateSaveInput,
  BatfishClientArtifactsRestoreInput,
  BatfishClientArtifactsSaveInput
} from '@israyyo/batfish-types';

const loadBuildState = () => import('../../build/cache/build-state');
const loadClientArtifactCache = () =>
  import('../../build/cache/client-artifact-cache');

/**
 * Service boundary for incremental build state and cached browser artifacts.
 * Keeps build-state persistence details behind a Cordis service so plugins do
 * not import filesystem cache modules directly.
 */
export default class BatfishBuildCache
  extends Service
  implements BatfishBuildCacheContract
{
  constructor(ctx: Context) {
    super(ctx, 'batfishBuildCache');
  }

  async checkBuildState(
    input: BatfishBuildStateCheckInput
  ): Promise<BatfishBuildStateCheckResult | undefined> {
    const buildState = await loadBuildState();
    const savedState = await buildState.loadBuildState(input.config);
    if (!savedState) return undefined;
    const result = await buildState.checkBuildState(savedState, {
      batfishConfig: input.config,
      projectDirectory: input.projectDirectory,
      rawConfig: input.rawConfig
    });
    return {
      upToDate: result.upToDate,
      canDeferStatic: result.canDeferStatic,
      canReuseClient: result.canReuseClient,
      clientCacheKey: result.clientCacheKey,
      dependencies: savedState.dependencies.map(
        (dependency: { path: string }) => dependency.path
      )
    };
  }

  async saveBuildState(input: BatfishBuildStateSaveInput): Promise<void> {
    const buildState = await loadBuildState();
    await buildState.saveBuildState({
      batfishConfig: input.config,
      projectDirectory: input.projectDirectory,
      rawConfig: input.rawConfig,
      dependencyPaths: input.dependencyPaths,
      ...(input.clientCacheKey ? { clientCacheKey: input.clientCacheKey } : {})
    });
  }

  async saveClientArtifacts(
    input: BatfishClientArtifactsSaveInput
  ): Promise<string | undefined> {
    const clientArtifactCache = await loadClientArtifactCache();
    return clientArtifactCache.saveClientArtifacts({
      batfishConfig: input.config,
      assetsDirectory: input.assetsDirectory,
      stats: input.stats,
      chunkHashes: input.chunkHashes
    });
  }

  async restoreClientArtifacts(
    input: BatfishClientArtifactsRestoreInput
  ): Promise<{ chunkHashes: Record<string, string> } | undefined> {
    const clientArtifactCache = await loadClientArtifactCache();
    return clientArtifactCache.restoreClientArtifacts({
      batfishConfig: input.config,
      key: input.key,
      assetsDirectory: input.assetsDirectory
    });
  }
}
