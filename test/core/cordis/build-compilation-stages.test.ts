import { runBuildCompilationStages } from '../../../packages/core/src/cordis/helpers/build-compilation-stages';

function createInput(overrides: Record<string, any> = {}) {
  const order: string[] = [];
  const stats: any = {
    startTime: 1,
    endTime: 2,
    compilation: {
      chunks: [{ name: 'main', hash: 'abc' }],
      fileDependencies: new Set(['/dep/client.ts'])
    }
  };
  const batfishConfig: any = {
    incremental: false,
    production: true,
    webpack: { stats: false }
  };
  const configService: any = {
    config: batfishConfig,
    stylesheetsIsEmpty: false,
    shouldInlineCss: true,
    outputDirectory: '/out',
    assetsDirectory: '/out/assets',
    assetsConfig: { assetsDir: '/out/assets', webpack: { stats: false } },
    projectDirectory: '/project',
    rawConfig: {}
  };
  const workspace: any = {
    clearOutput: vi.fn(async () => {
      order.push('clear-output');
    })
  };
  const webpack: any = {
    createClientConfig: vi.fn(async () => {
      order.push('create-client-config');
      return { entry: 'client' };
    }),
    createStaticConfig: vi.fn(async () => {
      order.push('create-static-config');
      return { entry: 'static' };
    }),
    compile: vi.fn(async () => {
      order.push('compile');
      return stats;
    }),
    writeStats: vi.fn(async () => {
      order.push('write-stats');
    })
  };
  const stylesheets: any = {
    compile: vi.fn(async () => {
      order.push('compile-css');
      return '/out/assets/style.css';
    })
  };
  const assets: any = {
    copy: vi.fn(async () => {
      order.push('copy-assets');
    }),
    registerCompiledAssets: vi.fn((options: any) => {
      order.push(`register-assets:${options.cssFilename}`);
    })
  };
  const html: any = {
    preloadBuild: vi.fn(() => order.push('preload-build')),
    preloadInlineCss: vi.fn(() => order.push('preload-inline-css'))
  };
  const buildCache: any = {
    saveClientArtifacts: vi.fn(async () => {
      order.push('save-client-artifacts');
      return 'cache-key';
    }),
    restoreClientArtifacts: vi.fn(async () => undefined)
  };
  const render: any = {
    planPageCache: vi.fn(async () => {
      order.push('plan-page-cache');
      return {
        pageCache: { cacheDirectory: '/cache', routeKeys: { '/': 'key' } },
        routes: [{ path: '/', chunkName: 'page', is404: false }],
        pageCacheComplete: false,
        templateCacheComplete: false
      };
    })
  };
  const performance: any = {
    measureStage: vi.fn(async (name: string, task: () => any) => {
      order.push(`stage:${name}`);
      return task();
    }),
    recordStage: vi.fn((stage: any) => {
      order.push(`record:${stage.name}:${stage.status}`);
      return stage;
    }),
    startStage: vi.fn((name: string) => {
      order.push(`stage-start:${name}`);
      return {
        end: (status = 'completed', metadata?: any) => {
          order.push(`stage-end:${name}:${status}`);
          return {
            name,
            durationMs: 0,
            status,
            ...(metadata ? { metadata } : {})
          };
        }
      };
    })
  };
  const progress: any = {
    weights: { prepare: 3, client: 27, static: 18, css: 12, copy: 6 },
    totalWeight: 100,
    report: vi.fn(),
    complete: vi.fn((_weight: number, label: string) =>
      order.push(`complete:${label}`)
    ),
    finish: vi.fn(),
    logTask: vi.fn(async (description: string, task: () => any) => {
      order.push(`task-start:${description}`);
      const result = await task();
      order.push(`task-end:${description}`);
      return result;
    })
  };
  const emitNotification = vi.fn((message: string) =>
    order.push(`notify:${message}`)
  );
  const input: any = {
    configService,
    workspace,
    webpack,
    stylesheets,
    assets,
    html,
    buildCache,
    render,
    performance,
    progress,
    dependencyPaths: new Set<string>(),
    deferStaticCompilation: false,
    reusableClientCacheKey: undefined,
    shouldInlineCss: true,
    emitNotification,
    ...overrides
  };
  return {
    input,
    order,
    stats,
    configService,
    workspace,
    webpack,
    stylesheets,
    assets,
    html,
    buildCache,
    render,
    performance,
    progress,
    emitNotification
  };
}

describe('runBuildCompilationStages', () => {
  test('runs non-incremental compilation tasks, preload once, and registers assets', async () => {
    const context = createInput();

    const result = await runBuildCompilationStages(context.input);

    expect(result).toEqual({
      renderPreparation: {
        skippedStaticCompilation: false,
        restoreTemplateCache: false
      },
      cssFilename: '/out/assets/style.css'
    });
    expect(context.workspace.clearOutput).toHaveBeenCalledWith(
      context.configService.config
    );
    expect(context.html.preloadBuild).toHaveBeenCalledTimes(1);
    expect(context.html.preloadInlineCss).toHaveBeenCalledTimes(1);
    expect(context.webpack.createClientConfig).toHaveBeenCalledWith(
      context.configService.assetsConfig
    );
    expect(context.webpack.createStaticConfig).toHaveBeenCalledWith(
      context.configService.assetsConfig
    );
    expect(context.stylesheets.compile).toHaveBeenCalledWith(
      context.configService.config,
      '/out/assets'
    );
    expect(context.assets.copy).toHaveBeenCalledWith(
      context.configService.config
    );
    expect(context.assets.registerCompiledAssets).toHaveBeenCalledWith({
      outputDirectory: '/out',
      assetsDirectory: '/out/assets',
      cssFilename: '/out/assets/style.css'
    });
    expect(context.render.planPageCache).not.toHaveBeenCalled();
    expect(context.buildCache.saveClientArtifacts).not.toHaveBeenCalled();
    expect(context.order).toEqual(
      expect.arrayContaining([
        'stage:clear-output',
        'clear-output',
        'complete:Bundling assets and compiling CSS ...',
        'stage:css-compile',
        'compile-css',
        'stage:bundle-client',
        'create-client-config',
        'preload-build',
        'preload-inline-css',
        'compile',
        'stage:compile-static',
        'stage:copy-assets',
        'copy-assets',
        'stage:register-assets',
        'register-assets:/out/assets/style.css'
      ])
    );
    expect([...context.input.dependencyPaths]).toEqual(['/dep/client.ts']);
  });

  test('saves incremental client cache and plans page cache in incremental builds', async () => {
    const base = createInput();
    const context = createInput();
    context.input.configService = {
      ...base.configService,
      config: {
        incremental: true,
        production: true,
        webpack: { stats: false }
      },
      assetsConfig: { assetsDir: '/out/assets', webpack: { stats: true } }
    };

    const result = await runBuildCompilationStages(context.input);

    expect(result.clientCacheKey).toBe('cache-key');
    expect(result.cssFilename).toBe('/out/assets/style.css');
    expect(result.pageCacheOptions).toEqual({
      cacheDirectory: '/cache',
      routeKeys: { '/': 'key' }
    });
    expect(result.renderPreparation).toEqual({
      skippedStaticCompilation: false,
      restoreTemplateCache: false,
      buildOptions: {
        pageCache: { cacheDirectory: '/cache', routeKeys: { '/': 'key' } }
      }
    });
    expect(context.buildCache.saveClientArtifacts).toHaveBeenCalledWith(
      expect.objectContaining({
        chunkHashes: { main: 'abc' },
        assetsDirectory: '/out/assets'
      })
    );
    expect(context.webpack.writeStats).toHaveBeenCalledWith(
      '/out',
      context.stats
    );
    expect(context.html.preloadBuild).not.toHaveBeenCalled();
    expect(context.render.planPageCache).toHaveBeenCalledWith({
      config: context.input.configService.config,
      cssFilename: '/out/assets/style.css',
      clientChunkHashes: { main: 'abc' },
      assetsDirectory: '/out/assets',
      shouldInlineCss: true,
      deferStaticCompilation: false
    });
    expect(context.order).toEqual(
      expect.arrayContaining([
        'stage:bundle-client',
        'stage:save-client-cache',
        'save-client-artifacts',
        'stage:compile-static',
        'stage:plan-page-cache',
        'plan-page-cache'
      ])
    );
  });

  test('records skipped static compilation when deferred pages are fully cached', async () => {
    const context = createInput({
      configService: {
        ...createInput().configService,
        stylesheetsIsEmpty: true,
        config: {
          incremental: true,
          production: true,
          webpack: { stats: false }
        }
      },
      deferStaticCompilation: true
    });
    context.render.planPageCache.mockResolvedValueOnce({
      pageCache: { cacheDirectory: '/cache', routeKeys: { '/': 'key' } },
      routes: [],
      pageCacheComplete: true,
      templateCacheComplete: false
    });

    const result = await runBuildCompilationStages(context.input);

    expect(result.renderPreparation).toEqual({
      skippedStaticCompilation: true,
      restoreTemplateCache: false,
      buildOptions: {
        pageCache: { cacheDirectory: '/cache', routeKeys: { '/': 'key' } },
        restoreCachedPagesOnly: true,
        routes: []
      }
    });
    expect(context.webpack.createStaticConfig).not.toHaveBeenCalled();
    expect(context.webpack.compile).toHaveBeenCalledTimes(1);
    expect(context.performance.recordStage).toHaveBeenCalledWith({
      name: 'compile-static',
      durationMs: 0,
      status: 'skipped',
      metadata: { reason: 'all-pages-cached' }
    });
    expect(context.progress.complete).toHaveBeenCalledWith(
      18,
      'Bundling assets and copying files ...'
    );
    expect(context.emitNotification).toHaveBeenCalledWith(
      'Skipped compiling static HTML; all pages reused from cache.'
    );
    expect(context.stylesheets.compile).not.toHaveBeenCalled();
  });

  test('restores reusable client artifacts and skips client compilation', async () => {
    const context = createInput({
      configService: {
        ...createInput().configService,
        config: {
          incremental: true,
          production: true,
          webpack: { stats: false }
        }
      },
      deferStaticCompilation: true,
      reusableClientCacheKey: 'cached-key'
    });
    context.render.planPageCache.mockResolvedValueOnce({
      pageCache: { cacheDirectory: '/cache', routeKeys: { '/': 'key' } },
      routes: [],
      pageCacheComplete: true,
      templateCacheComplete: false
    });
    context.buildCache.restoreClientArtifacts.mockResolvedValueOnce({
      chunkHashes: { main: 'cached' }
    });

    const result = await runBuildCompilationStages(context.input);

    expect(result.clientCacheKey).toBe('cached-key');
    expect(context.buildCache.restoreClientArtifacts).toHaveBeenCalledWith({
      config: context.input.configService.config,
      key: 'cached-key',
      assetsDirectory: '/out/assets'
    });
    expect(context.webpack.createClientConfig).not.toHaveBeenCalled();
    expect(context.performance.startStage).toHaveBeenCalledWith(
      'restore-client-cache'
    );
    expect(context.performance.measureStage).not.toHaveBeenCalledWith(
      'bundle-client',
      expect.any(Function)
    );
    expect(context.emitNotification).toHaveBeenCalledWith(
      expect.stringContaining('Reused cached browser bundle')
    );
  });
});
