import type {
  BatfishBuildStateCheckResult,
  BatfishCompilerStats
} from '@israyyo/batfish-types';

export interface BatfishIncrementalBuildPlan {
  upToDate: boolean;
  canDeferStatic: boolean;
  reusableClientCacheKey?: string;
  dependencies: string[];
}

export interface BatfishIncrementalBuildPlanOptions {
  webpackStats?: boolean;
}

/**
 * Normalize the incremental build state check into an orchestration plan:
 * exposes whether the build can early-return, whether static compilation can
 * be deferred, which client artifact cache key is reusable, and dependency
 * paths that should carry forward.
 */
export function createIncrementalBuildPlan(
  state: BatfishBuildStateCheckResult | undefined,
  options: BatfishIncrementalBuildPlanOptions = {}
): BatfishIncrementalBuildPlan {
  if (!state) {
    return {
      upToDate: false,
      canDeferStatic: false,
      dependencies: []
    };
  }
  const { webpackStats = false } = options;
  const reusableClientCacheKey =
    !webpackStats && state.canReuseClient && state.clientCacheKey
      ? state.clientCacheKey
      : undefined;
  return {
    upToDate: Boolean(state.upToDate),
    canDeferStatic: Boolean(state.canDeferStatic),
    ...(reusableClientCacheKey ? { reusableClientCacheKey } : {}),
    dependencies: Array.isArray(state.dependencies)
      ? [...state.dependencies]
      : []
  };
}

/**
 * Collect compiler dependency paths from webpack/rspack stats into a target
 * set. Invalid or missing dependency collections are ignored.
 */
export function collectCompilerDependencies(
  stats: BatfishCompilerStats,
  target: Set<string>
): void {
  try {
    const compilation: any = (stats as any).compilation;
    if (!compilation) return;
    const keys = [
      'fileDependencies',
      'buildDependencies',
      'contextDependencies'
    ];
    keys.forEach((key) => {
      const dependencies = compilation[key];
      if (
        !dependencies ||
        typeof dependencies[Symbol.iterator] !== 'function'
      ) {
        return;
      }
      for (const dependency of dependencies) {
        if (typeof dependency === 'string' && dependency) {
          target.add(dependency);
        }
      }
    });
  } catch (error) {
    // Dependency snapshots are only used by the opt-in no-change fast path.
  }
}
