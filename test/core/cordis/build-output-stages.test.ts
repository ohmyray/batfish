import { runBuildOutputStages } from '../../../packages/core/src/cordis/helpers/build-output-stages';

function createInput(overrides: Record<string, any> = {}) {
  const order: string[] = [];
  const configService: any = {
    config: {
      incremental: true,
      projectDirectory: '/project'
    },
    projectDirectory: '/project',
    rawConfig: { pagesDirectory: 'src/pages' }
  };
  const renderPreparation: any = {
    skippedStaticCompilation: false,
    restoreTemplateCache: false,
    buildOptions: { pageCache: { cacheDirectory: '/cache' } }
  };
  const pageCacheOptions: any = { cacheDirectory: '/cache' };
  const render: any = {
    render: vi.fn(async () => {
      order.push('render');
      return {
        totalPages: 2,
        renderedFiles: ['a.html'],
        renderedPages: [{ routePath: '/', filePath: 'a.html' }],
        manifestJs: 'manifest.js',
        cssUrl: '/assets/style.css',
        cssUrlPlaceholder: true,
        inlineCssApplied: false
      };
    })
  };
  const optimize: any = {
    optimize: vi.fn(async (options: any) => {
      order.push(`optimize:${options.renderedFiles?.length}`);
      return { inlineCssPerformed: true, finalizedPageCache: true };
    })
  };
  const eco: any = {
    generateSitemap: vi.fn(async () => {
      order.push('sitemap');
    })
  };
  const output: any = {
    cleanUpTempFiles: vi.fn(async () => {
      order.push('cleanup');
    })
  };
  const buildCache: any = {
    saveBuildState: vi.fn(async (state: any) => {
      order.push(`save-state:${state.clientCacheKey}`);
    })
  };
  const performance: any = {
    measureStage: vi.fn(async (name: string, task: () => any) => {
      order.push(`stage:${name}`);
      return task();
    })
  };
  const progress: any = {
    weights: { html: 17, inlineCss: 8, sitemap: 5, cleanup: 4 },
    totalWeight: 100,
    report: vi.fn((label: string) => order.push(`progress:${label}`)),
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
    render,
    optimize,
    eco,
    output,
    buildCache,
    performance,
    progress,
    renderPreparation,
    pageCacheOptions,
    cssFilename: '/out/assets/style.css',
    dependencyPaths: new Set(['/project/src/pages/index.tsx']),
    clientCacheKey: 'client-key',
    shouldInlineCss: true,
    shouldGenerateSitemap: true,
    emitNotification,
    ...overrides
  };
  return {
    input,
    order,
    configService,
    render,
    optimize,
    eco,
    output,
    buildCache,
    performance,
    progress,
    emitNotification
  };
}

describe('runBuildOutputStages', () => {
  test('runs render, optimize, sitemap, cleanup, and state persistence in order', async () => {
    const context = createInput();

    await runBuildOutputStages(context.input);

    expect(context.order).toEqual([
      'progress:Writing static HTML ...',
      'task-start:writing static HTML',
      'stage:render-html',
      'render',
      'task-end:writing static HTML',
      'complete:Writing static HTML ...',
      'notify:Reused 1 cached HTML page.',
      'progress:Inlining CSS in static HTML ...',
      'stage:optimize-html',
      'optimize:1',
      'complete:Inlining CSS in static HTML ...',
      'progress:Building sitemap ...',
      'task-start:building sitemap',
      'stage:generate-sitemap',
      'sitemap',
      'task-end:building sitemap',
      'complete:Building sitemap ...',
      'progress:Cleaning up temporary files ...',
      'task-start:cleaning up temporary files',
      'stage:cleanup-temp',
      'cleanup',
      'task-end:cleaning up temporary files',
      'complete:Cleaning up temporary files ...',
      'stage:save-build-state',
      'save-state:client-key'
    ]);
    expect(context.render.render).toHaveBeenCalledWith(
      context.configService.config,
      '/out/assets/style.css',
      context.input.renderPreparation.buildOptions
    );
    expect(context.optimize.optimize).toHaveBeenCalledWith({
      config: context.configService.config,
      cssFilename: '/out/assets/style.css',
      renderedFiles: ['a.html'],
      renderedPages: [{ routePath: '/', filePath: 'a.html' }],
      manifestJs: 'manifest.js',
      cssUrl: '/assets/style.css',
      cssUrlPlaceholder: true,
      templateInlineCssApplied: false,
      pageCacheDirectory: '/cache',
      shouldInlineCss: true
    });
    expect(context.buildCache.saveBuildState).toHaveBeenCalledWith({
      config: context.configService.config,
      projectDirectory: '/project',
      rawConfig: { pagesDirectory: 'src/pages' },
      dependencyPaths: context.input.dependencyPaths,
      clientCacheKey: 'client-key'
    });
  });

  test('skips optional stages and page-cache metadata when disabled', async () => {
    const context = createInput({
      configService: {
        config: { incremental: false, projectDirectory: '/project' },
        projectDirectory: '/project',
        rawConfig: {}
      },
      renderPreparation: {
        skippedStaticCompilation: false,
        restoreTemplateCache: false
      },
      pageCacheOptions: undefined,
      shouldInlineCss: false,
      shouldGenerateSitemap: false,
      clientCacheKey: undefined
    });
    const render = context.input.render;
    render.render.mockResolvedValueOnce({
      totalPages: 1,
      renderedFiles: ['a.html']
    });

    await runBuildOutputStages(context.input);

    expect(render.render).toHaveBeenCalledWith(
      context.input.configService.config,
      '/out/assets/style.css'
    );
    expect(context.optimize.optimize).toHaveBeenCalledWith({
      config: context.input.configService.config,
      cssFilename: '/out/assets/style.css',
      renderedFiles: ['a.html'],
      renderedPages: undefined,
      manifestJs: undefined,
      cssUrl: undefined,
      cssUrlPlaceholder: false,
      templateInlineCssApplied: false,
      pageCacheDirectory: undefined,
      shouldInlineCss: false
    });
    expect(context.eco.generateSitemap).not.toHaveBeenCalled();
    expect(context.buildCache.saveBuildState).not.toHaveBeenCalled();
    expect(context.progress.complete).not.toHaveBeenCalledWith(
      8,
      'Inlining CSS in static HTML ...'
    );
    expect(context.progress.complete).toHaveBeenCalledWith(
      4,
      'Cleaning up temporary files ...'
    );
  });

  test('stops subsequent stages when rendering or optimization fails', async () => {
    const renderFailure = createInput();
    renderFailure.input.render.render.mockRejectedValueOnce(
      new Error('render failed')
    );
    await expect(runBuildOutputStages(renderFailure.input)).rejects.toThrow(
      'render failed'
    );
    expect(renderFailure.optimize.optimize).not.toHaveBeenCalled();
    expect(renderFailure.progress.complete).not.toHaveBeenCalled();

    const optimizeFailure = createInput();
    optimizeFailure.input.optimize.optimize.mockRejectedValueOnce(
      new Error('optimize failed')
    );
    await expect(runBuildOutputStages(optimizeFailure.input)).rejects.toThrow(
      'optimize failed'
    );
    expect(optimizeFailure.eco.generateSitemap).not.toHaveBeenCalled();
    expect(optimizeFailure.buildCache.saveBuildState).not.toHaveBeenCalled();
  });
});
