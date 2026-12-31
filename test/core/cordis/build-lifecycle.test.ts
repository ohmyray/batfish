import { runBuildCompilationStages } from '../../../packages/core/src/cordis/helpers/build-compilation-stages';
import { runBuildLifecycle } from '../../../packages/core/src/cordis/helpers/build-lifecycle';
import { runBuildOutputStages } from '../../../packages/core/src/cordis/helpers/build-output-stages';
import { asMock } from '../../test-util/mock';

vi.mock(
  '../../../packages/core/src/cordis/helpers/build-compilation-stages',
  () => ({
    runBuildCompilationStages: vi.fn()
  })
);

vi.mock(
  '../../../packages/core/src/cordis/helpers/build-output-stages',
  () => ({
    runBuildOutputStages: vi.fn()
  })
);

const mockCompilation = asMock(runBuildCompilationStages);
const mockOutput = asMock(runBuildOutputStages);

function flushImmediate() {
  return new Promise<void>((resolve) => setImmediate(resolve));
}

function createInput(overrides: Record<string, any> = {}) {
  const config: any = {
    incremental: false,
    production: true,
    webpack: { stats: false }
  };
  const configService: any = {
    config,
    stylesheetsIsEmpty: false,
    shouldInlineCss: true,
    shouldGenerateSitemap: false,
    projectDirectory: '/project',
    rawConfig: {}
  };
  const reporter: any = {
    notify: vi.fn(),
    progress: vi.fn(),
    error: vi.fn(),
    done: vi.fn()
  };
  const performance: any = {
    beginBuild: vi.fn(),
    finishBuild: vi.fn(async () => undefined),
    measureStage: vi.fn(async (_name: string, task: () => any) => task()),
    recordStage: vi.fn()
  };
  const buildCache: any = {
    checkBuildState: vi.fn(async () => undefined)
  };
  const emitBeforeBuild = vi.fn();
  const emitAfterBuild = vi.fn();
  const input: any = {
    configService,
    reporter,
    workspace: {},
    webpack: {},
    stylesheets: {},
    assets: {},
    html: {},
    render: {},
    optimize: {},
    eco: {},
    output: {},
    buildCache,
    performance,
    emitBeforeBuild,
    emitAfterBuild,
    ...overrides
  };
  return {
    input,
    config,
    configService,
    reporter,
    performance,
    buildCache,
    emitBeforeBuild,
    emitAfterBuild
  };
}

describe('runBuildLifecycle', () => {
  beforeEach(() => {
    mockCompilation.mockReset();
    mockOutput.mockReset();
    mockCompilation.mockResolvedValue({
      renderPreparation: {
        skippedStaticCompilation: false,
        restoreTemplateCache: false
      }
    });
    mockOutput.mockResolvedValue(undefined);
  });

  test('runs compilation and output stages and finalizes a full build', async () => {
    const context = createInput();
    await runBuildLifecycle(context.input);
    await flushImmediate();

    expect(context.performance.beginBuild).toHaveBeenCalledWith({
      incremental: false,
      production: true
    });
    expect(context.emitBeforeBuild).toHaveBeenCalledWith(context.config);
    expect(mockCompilation).toHaveBeenCalledWith(
      expect.objectContaining({
        configService: context.configService,
        dependencyPaths: expect.any(Set),
        deferStaticCompilation: false,
        reusableClientCacheKey: undefined,
        shouldInlineCss: true
      })
    );
    expect(mockOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        configService: context.configService,
        dependencyPaths: expect.any(Set),
        clientCacheKey: undefined,
        shouldInlineCss: true,
        shouldGenerateSitemap: false
      })
    );
    expect(context.performance.finishBuild).toHaveBeenCalledTimes(1);
    expect(context.emitAfterBuild).toHaveBeenCalledWith(context.config);
    expect(context.reporter.notify).toHaveBeenCalledWith('Starting build ...');
    expect(context.reporter.notify).toHaveBeenCalledWith(
      expect.stringContaining('Finished build')
    );
    expect(context.reporter.done).toHaveBeenCalledTimes(1);
    expect(context.reporter.error).not.toHaveBeenCalled();
  });

  test('finishes early when the incremental build is up to date', async () => {
    const context = createInput();
    context.config.incremental = true;
    context.input.buildCache.checkBuildState.mockResolvedValue({
      upToDate: true,
      canDeferStatic: true,
      canReuseClient: false,
      dependencies: ['/dep/static.ts']
    });

    await runBuildLifecycle(context.input);
    await flushImmediate();

    expect(context.performance.recordStage).toHaveBeenCalledWith({
      name: 'cache-restore',
      durationMs: 0,
      status: 'cached',
      metadata: { upToDate: true }
    });
    expect(mockCompilation).not.toHaveBeenCalled();
    expect(mockOutput).not.toHaveBeenCalled();
    expect(context.performance.finishBuild).toHaveBeenCalledTimes(1);
    expect(context.emitAfterBuild).toHaveBeenCalledWith(context.config);
    expect(context.reporter.notify).toHaveBeenCalledWith(
      'Reused cached static HTML.'
    );
    expect(context.reporter.done).toHaveBeenCalledTimes(1);
  });

  test('forwards incremental plan flags and dependencies to stage helpers', async () => {
    const context = createInput();
    context.config.incremental = true;
    context.buildCache.checkBuildState.mockResolvedValue({
      upToDate: false,
      canDeferStatic: true,
      canReuseClient: true,
      clientCacheKey: 'client-cache-key',
      dependencies: ['/dep/static.ts']
    });
    mockCompilation.mockResolvedValue({
      renderPreparation: {
        skippedStaticCompilation: true,
        restoreTemplateCache: false
      },
      cssFilename: '/out/assets/style.css',
      clientCacheKey: 'new-client-cache-key'
    });

    await runBuildLifecycle(context.input);

    expect(context.performance.measureStage).toHaveBeenCalledWith(
      'incremental-state-check',
      expect.any(Function)
    );
    const compilationInput = mockCompilation.mock.calls[0][0];
    expect(compilationInput.deferStaticCompilation).toBe(true);
    expect(compilationInput.reusableClientCacheKey).toBe('client-cache-key');
    expect([...compilationInput.dependencyPaths]).toEqual(['/dep/static.ts']);
    const outputInput = mockOutput.mock.calls[0][0];
    expect([...outputInput.dependencyPaths]).toEqual(['/dep/static.ts']);
    expect(outputInput.clientCacheKey).toBe('new-client-cache-key');
    expect(outputInput.cssFilename).toBe('/out/assets/style.css');
  });

  test('finalizes performance and reports the original error on failure', async () => {
    const context = createInput();
    const error = new Error('compile failed');
    mockCompilation.mockRejectedValue(error);
    context.performance.finishBuild.mockRejectedValue(
      new Error('report failed')
    );

    await runBuildLifecycle(context.input);

    expect(context.performance.finishBuild).toHaveBeenCalledTimes(1);
    expect(context.reporter.error).toHaveBeenCalledWith(error);
    expect(context.emitAfterBuild).not.toHaveBeenCalled();
    expect(context.reporter.done).not.toHaveBeenCalled();
  });
});
