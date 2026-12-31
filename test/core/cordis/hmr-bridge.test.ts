import path from 'node:path';
import {
  createBatfishApp,
  HMRBridge
} from '../../../packages/core/src/cordis/index';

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
        pagesDirectory: path.join(process.cwd(), 'test/core/cordis')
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
      routeSignature: 'a'
    };
    const stateB = {
      chunkHashes: { app: 'b' },
      routes: [],
      routeSignature: 'b'
    };
    mockReadDevReloadState
      .mockResolvedValueOnce(stateA)
      .mockResolvedValueOnce(stateB);
    mockCreateTargetedReloadEvent.mockReturnValue({
      type: 'reload',
      routes: ['/guide/']
    });

    await hmr.handleCompilation(config, { name: 'first' }, false);
    expect(mockCreateTargetedReloadEvent).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();

    await hmr.handleCompilation(config, { name: 'second' }, true);
    expect(mockCreateTargetedReloadEvent).toHaveBeenCalledWith(stateA, stateB);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledWith({
      type: 'reload',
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
      .mockResolvedValueOnce({ routeSignature: 'a' })
      .mockResolvedValueOnce({ routeSignature: 'b' });
    mockCreateTargetedReloadEvent.mockReturnValue({
      type: 'reload',
      routes: ['/guide/']
    });

    await hmr.handleCompilation(config, { name: 'before-attach' }, false);
    const reload = vi.fn();
    hmr.attach({ port: 4321, reload, exit: vi.fn() });
    await hmr.handleCompilation(config, { name: 'after-attach' }, true);
    expect(mockCreateTargetedReloadEvent).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledWith({
      type: 'reload',
      routes: ['/guide/']
    });

    await app.ctx.batfishPlugins.dispose(descriptor.id);
    await app.dispose();
  });
});
