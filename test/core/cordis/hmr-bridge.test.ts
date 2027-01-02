import path from 'node:path';
import {
  createBatfishApp,
  HMRBridge
} from '../../../packages/core/src/cordis/index';
import BatfishRspackBridge from '../../../packages/core/src/cordis/services/rspack';

const { mockReadDevReloadState, mockCreateTargetedReloadEvent } = vi.hoisted(
  () => ({
    mockReadDevReloadState: vi.fn(),
    mockCreateTargetedReloadEvent: vi.fn()
  })
);

vi.mock('../../../packages/core/src/watch/targeted-reload', () => ({
  default: {
    readDevReloadState: mockReadDevReloadState,
    createTargetedReloadEvent: mockCreateTargetedReloadEvent
  },
  readDevReloadState: mockReadDevReloadState,
  createTargetedReloadEvent: mockCreateTargetedReloadEvent
}));

describe('HMRBridge', () => {
  beforeEach(() => {
    mockReadDevReloadState.mockReset();
    mockCreateTargetedReloadEvent.mockReset();
  });

  async function mountHmr() {
    const app = createBatfishApp({
      projectDirectory: process.cwd(),
      rawConfig: {
        srcDir: path.join(process.cwd(), 'test/core/cordis')
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    const descriptor = await app.ctx.batfishPlugins.use(HMRBridge);
    return { app, hmr: app.ctx.batfishHmr, descriptor };
  }

  test('attaches a dev server, forwards reload events, and detaches cleanly', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const reload = vi.fn();
    const detach = hmr.attach({
      port: 4321,
      reload,
      exit: vi.fn()
    });

    app.ctx.emit('batfish/reload', { type: 'reload', routes: ['/a/'] });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledWith({
      type: 'reload',
      routes: ['/a/']
    });

    detach();
    app.ctx.emit('batfish/reload', { type: 'reload' });
    expect(reload).toHaveBeenCalledTimes(1);

    const secondReload = vi.fn();
    hmr.attach({ port: 4322, reload: secondReload, exit: vi.fn() });
    await app.ctx.batfishPlugins.dispose(descriptor.id);
    expect(app.ctx.get('batfishHmr')).toBeUndefined();
    app.ctx.emit('batfish/reload', { type: 'css' });
    expect(secondReload).not.toHaveBeenCalled();
    await app.dispose();
  });

  test('computes targeted reloads in a serialized queue and emits after baseline compile', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const reload = vi.fn();
    hmr.attach({ port: 4321, reload, exit: vi.fn() });
    const config = app.ctx.batfishConfig.config;
    const stateA = {
      chunkHashes: { app: 'a' },
      routes: [],
      routeSignature: 'same-routes'
    };
    const stateB = {
      chunkHashes: { app: 'b' },
      routes: [],
      routeSignature: 'same-routes'
    };
    mockReadDevReloadState
      .mockResolvedValueOnce(stateA)
      .mockResolvedValueOnce(stateB);
    mockCreateTargetedReloadEvent.mockReturnValue({
      type: 'reload',
      routes: ['/guide/']
    });

    await hmr.handleCompilation(
      config,
      { name: 'first', hash: 'hash-a' },
      false
    );
    expect(mockCreateTargetedReloadEvent).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();

    await hmr.handleCompilation(
      config,
      { name: 'second', hash: 'hash-b' },
      true
    );
    expect(mockCreateTargetedReloadEvent).toHaveBeenCalledWith(stateA, stateB);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledWith({
      type: 'hmr',
      hash: 'hash-b',
      routes: ['/guide/']
    });

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });

  test('serializes concurrent compilation notifications', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const reload = vi.fn();
    hmr.attach({ port: 4321, reload, exit: vi.fn() });
    const config = app.ctx.batfishConfig.config;
    let resolveFirst: (value: any) => void = () => {};
    mockReadDevReloadState
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce({ routeSignature: 'b' });
    mockCreateTargetedReloadEvent.mockReturnValue({ type: 'reload' });

    const first = hmr.handleCompilation(config, { name: 'first' }, true);
    const second = hmr.handleCompilation(config, { name: 'second' }, true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mockReadDevReloadState).toHaveBeenCalledTimes(1);

    resolveFirst({ routeSignature: 'a' });
    await Promise.all([first, second]);
    expect(mockReadDevReloadState).toHaveBeenCalledTimes(2);
    expect(mockCreateTargetedReloadEvent).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledWith({ type: 'reload' });

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });

  test('keeps the baseline compilation observed before the server attaches', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const config = app.ctx.batfishConfig.config;
    mockReadDevReloadState
      .mockResolvedValueOnce({ routeSignature: 'same-routes' })
      .mockResolvedValueOnce({ routeSignature: 'same-routes' });
    mockCreateTargetedReloadEvent.mockReturnValue({
      type: 'reload',
      routes: ['/guide/']
    });

    await hmr.handleCompilation(
      config,
      { name: 'before-attach', hash: 'hash-a' },
      false
    );
    const reload = vi.fn();
    const markReady = vi.fn();
    hmr.attach({ port: 4321, reload, markReady, exit: vi.fn() });
    expect(markReady).toHaveBeenCalledTimes(1);
    await hmr.handleCompilation(
      config,
      { name: 'after-attach', hash: 'hash-b' },
      true
    );
    expect(markReady).toHaveBeenLastCalledWith('hash-b');
    expect(mockCreateTargetedReloadEvent).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledWith({
      type: 'hmr',
      hash: 'hash-b',
      routes: ['/guide/']
    });

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });

  test('marks the dev server ready after the first successful compilation and tracks later hashes', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const config = app.ctx.batfishConfig.config;
    const markReady = vi.fn();
    hmr.attach({
      port: 4321,
      reload: vi.fn(),
      markReady,
      exit: vi.fn()
    });
    expect(markReady).not.toHaveBeenCalled();

    hmr.handleCompilationError(config, {
      toJson: () => ({ errors: [] })
    });
    expect(markReady).not.toHaveBeenCalled();

    mockReadDevReloadState.mockResolvedValue({
      routeSignature: 'same-routes'
    });
    await hmr.handleCompilation(
      config,
      { name: 'first', hash: 'hash-a' },
      false
    );
    expect(markReady).toHaveBeenCalledTimes(1);
    expect(markReady).toHaveBeenLastCalledWith('hash-a');

    await hmr.handleCompilation(
      config,
      { name: 'second', hash: 'hash-b' },
      false
    );
    expect(markReady).toHaveBeenCalledTimes(2);
    expect(markReady).toHaveBeenLastCalledWith('hash-b');

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });

  test('falls back to a full reload when the route manifest changes', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const reload = vi.fn();
    hmr.attach({ port: 4321, reload, exit: vi.fn() });
    const config = app.ctx.batfishConfig.config;
    mockReadDevReloadState
      .mockResolvedValueOnce({ routeSignature: 'a' })
      .mockResolvedValueOnce({ routeSignature: 'b' });
    mockCreateTargetedReloadEvent.mockReturnValue({
      type: 'reload',
      routes: ['/guide/']
    });

    await hmr.handleCompilation(
      config,
      { name: 'first', hash: 'hash-a' },
      false
    );
    await hmr.handleCompilation(
      config,
      { name: 'second', hash: 'hash-b' },
      true
    );
    expect(reload).toHaveBeenCalledWith({ type: 'reload' });

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });

  test('shows debounced compile errors and clears the overlay on success', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const reload = vi.fn();
    hmr.attach({ port: 4321, reload, exit: vi.fn() });
    const config = app.ctx.batfishConfig.config;
    mockReadDevReloadState.mockResolvedValueOnce({
      chunkHashes: { app: 'base' },
      routes: [],
      routeSignature: 'same-routes'
    });
    await hmr.handleCompilation(
      config,
      { name: 'base', hash: 'base-hash' },
      false
    );
    const errorStats = {
      toJson: () => ({
        errors: [
          {
            message: '  × Module build failed: Unexpected token',
            moduleName: 'src/pages/broken.tsx',
            code: 'ModuleParseError'
          }
        ]
      })
    };

    hmr.handleCompilationError(config, errorStats);
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(reload).not.toHaveBeenCalled();

    await new Promise((resolve) => setTimeout(resolve, 180));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledWith({
      type: 'overlay',
      errors: [
        {
          message: '× Module build failed: Unexpected token',
          file: 'src/pages/broken.tsx',
          code: 'ModuleParseError'
        }
      ]
    });

    mockReadDevReloadState.mockResolvedValueOnce({
      chunkHashes: { app: 'fixed' },
      routes: [],
      routeSignature: 'same-routes'
    });
    mockCreateTargetedReloadEvent.mockReturnValue({
      type: 'reload',
      routes: ['/broken/']
    });
    await hmr.handleCompilation(
      config,
      { name: 'fixed', hash: 'fixed-hash' },
      true
    );
    expect(reload).toHaveBeenCalledTimes(3);
    expect(reload).toHaveBeenNthCalledWith(2, {
      type: 'overlay',
      errors: []
    });
    expect(reload).toHaveBeenNthCalledWith(3, {
      type: 'hmr',
      hash: 'fixed-hash',
      routes: ['/broken/']
    });

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });

  test('suppresses transient compile errors that resolve during the debounce window', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const reload = vi.fn();
    hmr.attach({ port: 4321, reload, exit: vi.fn() });
    const config = app.ctx.batfishConfig.config;
    const errorStats = {
      toJson: () => ({ errors: [{ message: 'Transient page removal error' }] })
    };
    mockReadDevReloadState.mockResolvedValueOnce({
      chunkHashes: { app: 'ok' },
      routes: [],
      routeSignature: 'same-routes'
    });

    hmr.handleCompilationError(config, errorStats);
    await new Promise((resolve) => setTimeout(resolve, 50));
    await hmr.handleCompilation(config, { name: 'ok', hash: 'ok-hash' }, false);
    await new Promise((resolve) => setTimeout(resolve, 240));
    expect(reload).not.toHaveBeenCalled();

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });

  test('combines stylesheet errors with compile errors until both sources recover', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const reload = vi.fn();
    hmr.attach({ port: 4321, reload, exit: vi.fn() });
    const config = app.ctx.batfishConfig.config;
    const styleError = {
      message: 'Unclosed block',
      file: 'src/styles.css',
      code: 'CssSyntaxError'
    };
    const compileError = {
      message: 'Unexpected token',
      file: 'src/pages/broken.tsx',
      code: 'ModuleParseError'
    };
    mockReadDevReloadState.mockResolvedValueOnce({
      chunkHashes: { app: 'base' },
      routes: [],
      routeSignature: 'same-routes'
    });
    await hmr.handleCompilation(
      config,
      { name: 'base', hash: 'base-hash' },
      false
    );

    hmr.handleStyleErrors([styleError]);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenLastCalledWith({
      type: 'overlay',
      errors: [styleError]
    });

    hmr.handleCompilationError(config, {
      toJson: () => ({ errors: [compileError] })
    });
    await new Promise((resolve) => setTimeout(resolve, 240));
    expect(reload).toHaveBeenLastCalledWith({
      type: 'overlay',
      errors: [compileError, styleError]
    });

    // Duplicate updates do not re-emit an identical overlay payload.
    hmr.handleStyleErrors([styleError]);
    expect(reload).toHaveBeenCalledTimes(2);

    // Clearing compile errors keeps the stylesheet error visible.
    mockReadDevReloadState.mockResolvedValueOnce({
      chunkHashes: { app: 'fixed-js' },
      routes: [],
      routeSignature: 'same-routes'
    });
    mockCreateTargetedReloadEvent.mockReturnValue({
      type: 'reload',
      routes: ['/broken/']
    });
    await hmr.handleCompilation(
      config,
      { name: 'fixed-js', hash: 'fixed-js-hash' },
      true
    );
    expect(reload).toHaveBeenNthCalledWith(3, {
      type: 'overlay',
      errors: [styleError]
    });
    expect(reload).toHaveBeenNthCalledWith(4, {
      type: 'hmr',
      hash: 'fixed-js-hash',
      routes: ['/broken/']
    });

    // Clearing stylesheet errors finally removes the overlay.
    hmr.handleStyleErrors([]);
    expect(reload).toHaveBeenNthCalledWith(5, {
      type: 'overlay',
      errors: []
    });
    expect(reload).toHaveBeenCalledTimes(5);

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });

  test('resets stylesheet errors when the dev server detaches', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const reload = vi.fn();
    const detach = hmr.attach({ port: 4321, reload, exit: vi.fn() });
    hmr.handleStyleErrors([
      { message: 'Unclosed block', file: 'src/styles.css' }
    ]);
    expect(reload).toHaveBeenCalledTimes(1);
    detach();
    hmr.handleStyleErrors([]);
    expect(reload).toHaveBeenCalledTimes(1);

    const secondReload = vi.fn();
    hmr.attach({ port: 4322, reload: secondReload, exit: vi.fn() });
    hmr.handleStyleErrors([
      { message: 'Updated block error', file: 'src/styles.css' }
    ]);
    expect(secondReload).toHaveBeenCalledWith({
      type: 'overlay',
      errors: [{ message: 'Updated block error', file: 'src/styles.css' }]
    });

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });

  test('registers and removes lazy compilation middleware with the compiler', async () => {
    const { app, hmr, descriptor } = await mountHmr();
    const remove = vi.fn();
    const use = vi.fn().mockReturnValue(remove);
    const middleware = vi.fn();
    const factory = vi
      .spyOn(BatfishRspackBridge, 'lazyCompilationMiddleware')
      .mockReturnValue(middleware);
    hmr.attach({
      port: 4321,
      reload: vi.fn(),
      exit: vi.fn(),
      use
    });
    const compiler = { options: { lazyCompilation: { imports: true } } };
    hmr.attachCompiler(compiler);
    expect(factory).toHaveBeenCalledWith(compiler);
    expect(use).toHaveBeenCalledTimes(1);
    expect(typeof use.mock.calls[0][0]).toBe('function');

    hmr.attachCompiler({ options: {} });
    expect(remove).toHaveBeenCalledTimes(1);
    expect(use).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledTimes(1);

    factory.mockRestore();
    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });
});
