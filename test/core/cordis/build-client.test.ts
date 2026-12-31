import {
  buildClientBundle,
  restoreClientBundle
} from '../../../packages/core/src/cordis/helpers/build-client';

function createPerformance(order: string[] = []) {
  return {
    measureStage: vi.fn(async (name: string, task: () => any) => {
      order.push(`stage:${name}`);
      return task();
    })
  } as any;
}

describe('buildClientBundle', () => {
  test('compiles the browser bundle, notifies before writing stats, and skips cache in non-incremental builds', async () => {
    const order: string[] = [];
    const stats: any = {
      startTime: 1,
      endTime: 2,
      compilation: { chunks: [{ name: 'main', hash: 'abc' }] }
    };
    const webpack = {
      createClientConfig: vi.fn(async () => {
        order.push('create-config');
        return { entry: 'client' };
      }),
      compile: vi.fn(async () => {
        order.push('compile');
        return stats;
      }),
      writeStats: vi.fn(async () => {
        order.push('write-stats');
      })
    } as any;
    const buildCache = {
      saveClientArtifacts: vi.fn(async () => {
        order.push('save-client');
        return 'cache-key';
      })
    } as any;
    const scheduleStageModulePreload = vi.fn(() => {
      order.push('preload');
    });
    const onCompiled = vi.fn(() => {
      order.push('compiled');
    });

    const result = await buildClientBundle({
      config: { incremental: false } as any,
      compileConfig: { webpack: { stats: true } } as any,
      outputDirectory: '/out',
      assetsDirectory: '/out/assets',
      webpack,
      buildCache,
      performance: createPerformance(order),
      scheduleStageModulePreload,
      onCompiled
    });

    expect(result).toEqual({
      stats,
      chunkHashes: { main: 'abc' }
    });
    expect(order).toEqual([
      'stage:bundle-client',
      'create-config',
      'preload',
      'compile',
      'compiled',
      'write-stats'
    ]);
    expect(webpack.writeStats).toHaveBeenCalledWith('/out', stats);
    expect(buildCache.saveClientArtifacts).not.toHaveBeenCalled();
    expect(onCompiled).toHaveBeenCalledWith(stats, { main: 'abc' });
  });

  test('saves incremental client artifacts and returns the saved cache key', async () => {
    const order: string[] = [];
    const stats: any = {
      startTime: 1,
      endTime: 2,
      compilation: { chunks: [{ name: 'main', hash: 'abc' }] }
    };
    const config = { incremental: true } as any;
    const webpack = {
      createClientConfig: vi.fn(async () => ({})),
      compile: vi.fn(async () => stats),
      writeStats: vi.fn(async () => {
        order.push('write-stats');
      })
    } as any;
    const buildCache = {
      saveClientArtifacts: vi.fn(async () => {
        order.push('save-client');
        return 'cache-key';
      })
    } as any;

    const result = await buildClientBundle({
      config,
      compileConfig: { webpack: { stats: false } } as any,
      outputDirectory: '/out',
      assetsDirectory: '/out/assets',
      webpack,
      buildCache,
      performance: createPerformance(order),
      scheduleStageModulePreload: vi.fn(),
      onCompiled: () => {
        order.push('compiled');
      }
    });

    expect(result.cacheKey).toBe('cache-key');
    expect(webpack.writeStats).not.toHaveBeenCalled();
    expect(buildCache.saveClientArtifacts).toHaveBeenCalledWith({
      config,
      assetsDirectory: '/out/assets',
      stats,
      chunkHashes: { main: 'abc' }
    });
    expect(order).toEqual([
      'stage:bundle-client',
      'compiled',
      'stage:save-client-cache',
      'save-client'
    ]);
  });

  test('propagates compilation errors', async () => {
    const webpack = {
      createClientConfig: vi.fn(async () => ({})),
      compile: vi.fn(async () => {
        throw new Error('compile failed');
      }),
      writeStats: vi.fn()
    } as any;
    const buildCache = {
      saveClientArtifacts: vi.fn()
    } as any;
    const performance = {
      measureStage: vi.fn(async (_name: string, task: () => any) => task())
    } as any;

    await expect(
      buildClientBundle({
        config: { incremental: false } as any,
        compileConfig: {} as any,
        outputDirectory: '/out',
        assetsDirectory: '/out/assets',
        webpack,
        buildCache,
        performance,
        scheduleStageModulePreload: vi.fn()
      })
    ).rejects.toThrow('compile failed');
    expect(buildCache.saveClientArtifacts).not.toHaveBeenCalled();
  });
});

describe('restoreClientBundle', () => {
  test('returns restored chunk hashes and records a cached stage', async () => {
    const end = vi.fn();
    const performance = {
      startStage: vi.fn(() => ({ end }))
    } as any;
    const buildCache = {
      restoreClientArtifacts: vi.fn(async () => ({
        chunkHashes: { main: 'hash' }
      }))
    } as any;
    const config = { incremental: true } as any;

    const result = await restoreClientBundle({
      config,
      cacheKey: 'client-key',
      assetsDirectory: '/out/assets',
      buildCache,
      performance
    });

    expect(result).toEqual({
      restored: true,
      chunkHashes: { main: 'hash' },
      cacheKey: 'client-key'
    });
    expect(performance.startStage).toHaveBeenCalledWith('restore-client-cache');
    expect(buildCache.restoreClientArtifacts).toHaveBeenCalledWith({
      config,
      key: 'client-key',
      assetsDirectory: '/out/assets'
    });
    expect(end).toHaveBeenCalledWith('cached');
  });

  test('records a skipped stage when cached artifacts are missing', async () => {
    const end = vi.fn();
    const performance = {
      startStage: vi.fn(() => ({ end }))
    } as any;
    const buildCache = {
      restoreClientArtifacts: vi.fn(async () => undefined)
    } as any;

    const result = await restoreClientBundle({
      config: {} as any,
      cacheKey: 'client-key',
      assetsDirectory: '/out/assets',
      buildCache,
      performance
    });

    expect(result).toEqual({ restored: false });
    expect(end).toHaveBeenCalledWith('skipped', { restored: false });
  });

  test('records a failed stage and falls back on restore errors', async () => {
    const end = vi.fn();
    const performance = {
      startStage: vi.fn(() => ({ end }))
    } as any;
    const error = new Error('restore failed');
    const buildCache = {
      restoreClientArtifacts: vi.fn(async () => {
        throw error;
      })
    } as any;

    const result = await restoreClientBundle({
      config: {} as any,
      cacheKey: 'client-key',
      assetsDirectory: '/out/assets',
      buildCache,
      performance
    });

    expect(result).toEqual({ restored: false, error });
    expect(end).toHaveBeenCalledWith('failed');
  });
});
