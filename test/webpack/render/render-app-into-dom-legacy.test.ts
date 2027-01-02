/**
 * @vitest-environment jsdom
 */
import { renderAppIntoDom } from '../../../packages/webpack/src/render/render-app-into-dom';

const mocks = vi.hoisted(() => ({
  legacyHydrate: vi.fn(),
  legacyRender: vi.fn()
}));

vi.mock('react-dom/client', () => ({
  createRoot: undefined,
  hydrateRoot: undefined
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

describe('renderAppIntoDom legacy React fallback', () => {
  let container: HTMLElement;

  beforeEach(() => {
    clearEnv();
    document.body.innerHTML = '<div id="batfish-content"></div>';
    container = document.getElementById('batfish-content') as HTMLElement;
    mocks.legacyHydrate.mockReset();
    mocks.legacyRender.mockReset();
  });

  afterEach(() => {
    clearEnv();
    document.body.innerHTML = '';
  });

  test('falls back to ReactDOM.hydrate when react-dom/client is unavailable', () => {
    const app = { id: 'legacy-hydrate' } as any;
    renderAppIntoDom(app);
    expect(mocks.legacyHydrate).toHaveBeenCalledWith(app, container);
    expect(mocks.legacyRender).not.toHaveBeenCalled();
  });

  test('falls back to ReactDOM.render in development when react-dom/client is unavailable', () => {
    process.env.DEV_SERVER = 'true';
    const app = { id: 'legacy-render' } as any;
    renderAppIntoDom(app);
    expect(mocks.legacyRender).toHaveBeenCalledWith(app, container);
    expect(mocks.legacyHydrate).not.toHaveBeenCalled();
  });
});
