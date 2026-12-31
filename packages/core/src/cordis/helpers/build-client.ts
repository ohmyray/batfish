import type {
  BatfishBuildCacheContract,
  BatfishCompilerStats,
  BatfishConfig,
  BatfishPerformanceContract,
  BatfishWebpackContract
} from '@israyyo/batfish-types';
import getChunkHashes from '../../shared/utils/get-chunk-hashes';

export interface BatfishClientBundleBuildInput {
  config: BatfishConfig;
  compileConfig: BatfishConfig;
  outputDirectory: string;
  assetsDirectory: string;
  webpack: BatfishWebpackContract;
  buildCache: BatfishBuildCacheContract;
  performance: BatfishPerformanceContract;
  scheduleStageModulePreload(): void;
  onCompiled?(
    stats: BatfishCompilerStats,
    chunkHashes: Record<string, string>
  ): void;
}

export interface BatfishClientBundleBuildResult {
  stats: BatfishCompilerStats;
  chunkHashes: Record<string, string>;
  cacheKey?: string;
}

/**
 * Compile the browser bundle, expose stats/chunk hashes to the caller before
 * persistence, and save incremental client artifacts when enabled.
 */
export async function buildClientBundle(
  input: BatfishClientBundleBuildInput
): Promise<BatfishClientBundleBuildResult> {
  const {
    config,
    compileConfig,
    outputDirectory,
    assetsDirectory,
    webpack,
    buildCache,
    performance,
    scheduleStageModulePreload,
    onCompiled
  } = input;
  const stats = await performance.measureStage('bundle-client', async () => {
    const webpackConfig = await webpack.createClientConfig(compileConfig);
    scheduleStageModulePreload();
    return webpack.compile(webpackConfig);
  });
  const chunkHashes = getChunkHashes(stats);
  onCompiled?.(stats, chunkHashes);
  if (compileConfig.webpack.stats) {
    await webpack.writeStats(outputDirectory, stats);
  }
  let cacheKey: string | undefined;
  if (config.incremental) {
    cacheKey = await performance.measureStage('save-client-cache', () =>
      buildCache.saveClientArtifacts({
        config,
        assetsDirectory,
        stats,
        chunkHashes
      })
    );
  }
  return {
    stats,
    chunkHashes,
    ...(cacheKey ? { cacheKey } : {})
  };
}

export interface BatfishClientBundleRestoreInput {
  config: BatfishConfig;
  cacheKey: string;
  assetsDirectory: string;
  buildCache: BatfishBuildCacheContract;
  performance: BatfishPerformanceContract;
}

export type BatfishClientBundleRestoreResult =
  | {
      restored: true;
      chunkHashes: Record<string, string>;
      cacheKey: string;
    }
  | {
      restored: false;
      error?: unknown;
    };

/**
 * Try to restore cached client artifacts and record the cache outcome as a
 * performance stage. Failures are reported to the caller as a miss so the
 * orchestrator can fall back to compiling the bundle.
 */
export async function restoreClientBundle(
  input: BatfishClientBundleRestoreInput
): Promise<BatfishClientBundleRestoreResult> {
  const { config, cacheKey, assetsDirectory, buildCache, performance } = input;
  const stage = performance.startStage('restore-client-cache');
  try {
    const restored = await buildCache.restoreClientArtifacts({
      config,
      key: cacheKey,
      assetsDirectory
    });
    if (restored) {
      stage.end('cached');
      return {
        restored: true,
        chunkHashes: restored.chunkHashes,
        cacheKey
      };
    }
    stage.end('skipped', { restored: false });
    return { restored: false };
  } catch (error) {
    stage.end('failed');
    return { restored: false, error };
  }
}
