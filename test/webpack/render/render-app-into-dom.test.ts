/**
 * @vitest-environment jsdom
 */
import { renderAppIntoDom } from '../../../packages/webpack/src/render/render-app-into-dom';

const mocks = vi.hoisted(() => ({
  createRoot: vi.fn(),
  hydrateRoot: vi.fn(),
  legacyHydrate: vi.fn(),
  legacyRender: vi.fn()
}));

vi.mock('react-dom/client', () => ({
  createRoot: mocks.createRoot,
  hydrateRoot: mocks.hydrateRoot
}));

vi.mock('react-dom', () => ({
  default: {
    hydrate: mocks.legacyHydrate,
    render: mocks.legacyRender
  }
}));

function clearEnv() {
  delete process.env.DEV_SERVER;
  delete process.env.BATFISH_SPA;
  delete process.env.BATFISH_STATIC_STUB;
}

describe('renderAppIntoDom', () => {
  let container: HTMLElement;

  beforeEach(() => {
    clearEnv();
    document.body.innerHTML = '<div id="batfish-content"></div>';
    container = document.getElementById('batfish-content') as HTMLElement;
    mocks.createRoot.mockReset();
    mocks.hydrateRoot.mockReset();
    mocks.legacyHydrate.mockReset();
    mocks.legacyRender.mockReset();
  });

  afterEach(() => {
    clearEnv();
    document.body.innerHTML = '';
  });

  test('hydrates with react-dom/client and reuses the root for updates', () => {
    const root = { render: vi.fn() };
    mocks.hydrateRoot.mockReturnValue(root);
    const firstApp = { id: 'first' } as any;
    const secondApp = { id: 'second' } as any;

    renderAppIntoDom(firstApp);
    expect(mocks.hydrateRoot).toHaveBeenCalledTimes(1);
    expect(mocks.hydrateRoot).toHaveBeenCalledWith(container, firstApp);
    expect((container as any).__batfishReactRoot).toBe(root);

    renderAppIntoDom(secondApp);
    expect(mocks.hydrateRoot).toHaveBeenCalledTimes(1);
    expect(root.render).toHaveBeenCalledWith(secondApp);
    expect(mocks.legacyHydrate).not.toHaveBeenCalled();
    expect(mocks.legacyRender).not.toHaveBeenCalled();
  });

  test('uses createRoot from react-dom/client in development', () => {
    process.env.DEV_SERVER = 'true';
    const root = { render: vi.fn() };
    mocks.createRoot.mockReturnValue(root);
    const app = { id: 'dev' } as any;

    renderAppIntoDom(app);
    expect(mocks.createRoot).toHaveBeenCalledTimes(1);
    expect(mocks.createRoot).toHaveBeenCalledWith(container);
    expect(root.render).toHaveBeenCalledWith(app);
    expect(mocks.hydrateRoot).not.toHaveBeenCalled();
  });

  test('uses createRoot for SPA rendering', () => {
    process.env.BATFISH_SPA = 'true';
    const root = { render: vi.fn() };
    mocks.createRoot.mockReturnValue(root);
    const app = { id: 'spa' } as any;

    renderAppIntoDom(app);
    expect(mocks.createRoot).toHaveBeenCalledWith(container);
    expect(root.render).toHaveBeenCalledWith(app);
    expect(mocks.hydrateRoot).not.toHaveBeenCalled();
  });
});
