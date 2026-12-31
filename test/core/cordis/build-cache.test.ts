import path from 'node:path';
import {
  createBatfishApp,
  BatfishBuildCache
} from '../../../packages/core/src/cordis/index';

const mocks = vi.hoisted(() => ({
  loadBuildState: vi.fn(),
  checkBuildState: vi.fn(),
  saveBuildState: vi.fn(),
  saveClientArtifacts: vi.fn(),
  restoreClientArtifacts: vi.fn()
}));

vi.mock('../../../packages/core/src/build/cache/build-state', () => ({
  loadBuildState: mocks.loadBuildState,
  checkBuildState: mocks.checkBuildState,
  saveBuildState: mocks.saveBuildState
}));

vi.mock('../../../packages/core/src/build/cache/client-artifact-cache', () => ({
  saveClientArtifacts: mocks.saveClientArtifacts,
  restoreClientArtifacts: mocks.restoreClientArtifacts
}));

describe('BatfishBuildCache (batfishBuildCache)', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
  });

  function createApp() {
    return createBatfishApp({
      projectDirectory: '/tmp/batfish-build-cache-project',
      rawConfig: {
        pagesDirectory: path.join(process.cwd(), 'test/core/cordis')
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
  }

  test('checks saved build state and exposes previous dependency paths', async () => {
    const app = createApp();
    await app.ready;
    expect(app.ctx.batfishBuildCache).toBeInstanceOf(BatfishBuildCache);
    const config = app.configService.config;
    const savedState = {
      dependencies: [{ path: '/project/pages/index.md' }]
    };
    mocks.loadBuildState.mockResolvedValue(savedState);
    mocks.checkBuildState.mockResolvedValue({
      upToDate: false,
      canDeferStatic: true,
      canReuseClient: true,
      clientCacheKey: 'client-key'
    });

    const result = await app.ctx.batfishBuildCache.checkBuildState({
      config,
      projectDirectory: '/tmp/batfish-build-cache-project',
      rawConfig: { production: true }
    });

    expect(result).toEqual({
      upToDate: false,
      canDeferStatic: true,
      canReuseClient: true,
      clientCacheKey: 'client-key',
      dependencies: ['/project/pages/index.md']
    });
    expect(mocks.checkBuildState).toHaveBeenCalledWith(savedState, {
      batfishConfig: config,
      projectDirectory: '/tmp/batfish-build-cache-project',
      rawConfig: { production: true }
    });
    await app.dispose();
  });

  test('returns undefined when no build state is available', async () => {
    const app = createApp();
    await app.ready;
    mocks.loadBuildState.mockResolvedValue(null);
    const result = await app.ctx.batfishBuildCache.checkBuildState({
      config: app.configService.config,
      projectDirectory: '/tmp/batfish-build-cache-project',
      rawConfig: {}
    });
    expect(result).toBeUndefined();
    expect(mocks.checkBuildState).not.toHaveBeenCalled();
    await app.dispose();
  });

  test('saves build state and proxies client artifact cache calls', async () => {
    const app = createApp();
    await app.ready;
    const config = app.configService.config;
    mocks.saveBuildState.mockResolvedValue(undefined);
    await app.ctx.batfishBuildCache.saveBuildState({
      config,
      projectDirectory: '/project',
      rawConfig: { production: true },
      dependencyPaths: ['/a', '/b'],
      clientCacheKey: 'key'
    });
    expect(mocks.saveBuildState).toHaveBeenCalledWith({
      batfishConfig: config,
      projectDirectory: '/project',
      rawConfig: { production: true },
      dependencyPaths: ['/a', '/b'],
      clientCacheKey: 'key'
    });

    mocks.saveClientArtifacts.mockResolvedValue('saved-key');
    const stats = {
      startTime: 1,
      endTime: 2,
      compilation: {},
      toJson: () => ({}),
      toString: () => '',
      hasErrors: () => false
    };
    await expect(
      app.ctx.batfishBuildCache.saveClientArtifacts({
        config,
        assetsDirectory: '/out/assets',
        stats: stats as any,
        chunkHashes: { app: 'abc' }
      })
    ).resolves.toBe('saved-key');
    expect(mocks.saveClientArtifacts).toHaveBeenCalledWith({
      batfishConfig: config,
      assetsDirectory: '/out/assets',
      stats,
      chunkHashes: { app: 'abc' }
    });

    mocks.restoreClientArtifacts.mockResolvedValue({
      chunkHashes: { app: 'abc' }
    });
    await expect(
      app.ctx.batfishBuildCache.restoreClientArtifacts({
        config,
        key: 'saved-key',
        assetsDirectory: '/out/assets'
      })
    ).resolves.toEqual({ chunkHashes: { app: 'abc' } });
    expect(mocks.restoreClientArtifacts).toHaveBeenCalledWith({
      batfishConfig: config,
      key: 'saved-key',
      assetsDirectory: '/out/assets'
    });
    await app.dispose();
  });
});
