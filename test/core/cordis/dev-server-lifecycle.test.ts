import { runDevServerLifecycle } from '../../../packages/core/src/cordis/helpers/dev-server-lifecycle';

function createInput(overrides: Record<string, any> = {}) {
  const order: string[] = [];
  const config: any = {
    port: 6666,
    siteBasePath: '/docs/',
    outputDirectory: '/tmp/batfish-dev-output'
  };
  const configService: any = { config };
  const reporter: any = {
    progressAt: vi.fn((percent: number) => {
      order.push(`progress:${percent}`);
    }),
    notifyAll: vi.fn((...messages: string[]) => {
      order.push(`notify:${messages[0]}`);
    }),
    error: vi.fn((error: unknown) => {
      order.push(`error:${(error as Error).message}`);
    })
  };
  const workspace: any = {
    clearOutput: vi.fn(async () => {
      order.push('clear-output');
    })
  };
  const stylesheets: any = {
    compile: vi.fn(async () => {
      order.push('compile-css');
      return undefined;
    }),
    watch: vi.fn(async () => {
      order.push('watch-css');
      return () => order.push('stop-css');
    })
  };
  const assets: any = {
    copy: vi.fn(async () => {
      order.push('copy-assets');
    }),
    watch: vi.fn(async () => {
      order.push('watch-assets');
      return () => order.push('stop-assets');
    })
  };
  const server: any = {
    checkPort: vi.fn(async () => {
      order.push('check-port');
      return 6667;
    }),
    startDevServer: vi.fn(async () => {
      order.push('start-server');
      return { port: 6667 };
    }),
    stopDevServer: vi.fn(() => {
      order.push('stop-server');
    })
  };
  const watcher: any = {
    watchWebpack: vi.fn(async () => {
      order.push('watch-webpack');
      return () => order.push('stop-webpack');
    })
  };
  const hmr: any = {
    attach: vi.fn(() => {
      order.push('attach-hmr');
      return () => order.push('detach-hmr');
    })
  };
  const cleanupCallbacks: Array<() => void> = [];
  let firstCompileHandler: (() => void) | undefined;
  const offFirstCompile = vi.fn(() => order.push('off-first-compile'));
  const registerCleanup = vi.fn((cleanup: () => void) => {
    cleanupCallbacks.push(cleanup);
  });
  const onFirstCompile = vi.fn((handler: () => void) => {
    firstCompileHandler = handler;
    return offFirstCompile;
  });
  const emitReady = vi.fn((port: number) => {
    order.push(`ready:${port}`);
  });
  const input: any = {
    configService,
    reporter,
    workspace,
    stylesheets,
    assets,
    server,
    watcher,
    hmr,
    registerCleanup,
    onFirstCompile,
    emitReady,
    ...overrides
  };
  return {
    input,
    order,
    config,
    reporter,
    workspace,
    stylesheets,
    assets,
    server,
    watcher,
    hmr,
    cleanupCallbacks,
    getFirstCompileHandler: () => firstCompileHandler,
    offFirstCompile,
    registerCleanup,
    onFirstCompile,
    emitReady
  };
}

describe('runDevServerLifecycle', () => {
  test('starts dev resources, announces readiness once, and stops everything once', async () => {
    const context = createInput();

    await runDevServerLifecycle(context.input);

    expect(context.workspace.clearOutput).toHaveBeenCalledWith(context.config);
    expect(context.server.checkPort).toHaveBeenCalledWith(6666);
    expect(context.stylesheets.compile).toHaveBeenCalledWith(context.config);
    expect(context.assets.copy).toHaveBeenCalledWith(context.config);
    expect(context.watcher.watchWebpack).toHaveBeenCalledWith(context.config);
    expect(context.server.startDevServer).toHaveBeenCalledWith(
      context.config,
      6667
    );
    expect(context.hmr.attach).toHaveBeenCalledTimes(1);
    expect(context.stylesheets.watch).toHaveBeenCalledWith(context.config);
    expect(context.assets.watch).toHaveBeenCalledWith(context.config);
    expect(context.emitReady).not.toHaveBeenCalled();
    expect(context.order).toEqual(
      expect.arrayContaining([
        'clear-output',
        'check-port',
        'compile-css',
        'copy-assets',
        'watch-webpack',
        'progress:5',
        'progress:55',
        'start-server',
        'attach-hmr',
        'progress:70'
      ])
    );

    const firstCompile = context.getFirstCompileHandler()!;
    firstCompile();
    firstCompile();
    expect(context.emitReady).toHaveBeenCalledTimes(1);
    expect(context.emitReady).toHaveBeenCalledWith(6667);
    expect(context.reporter.progressAt).toHaveBeenCalledWith(
      100,
      'Ready',
      true
    );

    const stopAll = context.cleanupCallbacks[0];
    const offFirstCompile = context.cleanupCallbacks[1];
    stopAll();
    stopAll();
    expect(context.order.filter((entry) => entry === 'stop-css')).toHaveLength(
      1
    );
    expect(
      context.order.filter((entry) => entry === 'stop-assets')
    ).toHaveLength(1);
    expect(
      context.order.filter((entry) => entry === 'stop-webpack')
    ).toHaveLength(1);
    expect(
      context.order.filter((entry) => entry === 'detach-hmr')
    ).toHaveLength(1);
    expect(
      context.order.filter((entry) => entry === 'stop-server')
    ).toHaveLength(1);
    offFirstCompile();
    expect(context.offFirstCompile).toHaveBeenCalledTimes(1);
  });

  test('reports setup errors and still cleans up acquired resources', async () => {
    const context = createInput();
    const error = new Error('copy failed');
    context.assets.copy.mockRejectedValue(error);

    await runDevServerLifecycle(context.input);

    expect(context.reporter.error).toHaveBeenCalledWith(error);
    expect(context.server.startDevServer).not.toHaveBeenCalled();
    expect(context.emitReady).not.toHaveBeenCalled();
    context.cleanupCallbacks[0]();
    expect(context.order).toContain('stop-webpack');
  });

  test('stops the server without attaching HMR when cleanup happens during startup', async () => {
    const context = createInput();
    let resolveStartServer!: (server: any) => void;
    let markStartCalled!: () => void;
    const startCalled = new Promise<void>((resolve) => {
      markStartCalled = resolve;
    });
    const server = { port: 6667 };
    context.server.startDevServer.mockImplementation(() => {
      markStartCalled();
      return new Promise((resolve) => {
        resolveStartServer = resolve;
      });
    });

    const run = runDevServerLifecycle(context.input);
    await startCalled;
    context.cleanupCallbacks[0]();
    resolveStartServer(server);
    await run;

    expect(context.server.stopDevServer).toHaveBeenCalledWith(server);
    expect(context.hmr.attach).not.toHaveBeenCalled();
    expect(context.stylesheets.watch).not.toHaveBeenCalled();
    expect(context.assets.watch).not.toHaveBeenCalled();
    expect(context.emitReady).not.toHaveBeenCalled();
  });
});
