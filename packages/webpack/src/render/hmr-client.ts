export interface BatfishHotRuntime {
  accept?: (...args: any[]) => void;
  check?: (apply: boolean) => Promise<any> | null;
  status?: () => string;
}

export interface BatfishHmrPayload {
  hash?: string;
  routes?: string[];
}

export interface BatfishHmrSetupOptions {
  hot?: BatfishHotRuntime;
  /** Re-load the current page module and update the mounted application. */
  refresh: () => unknown;
}

/** Normalise a route path the same way the dev HTML fallback does. */
export function normaliseHmrRoute(value: unknown): string {
  const path = String(value || '')
    .replace(/\/index\.html?$/i, '/')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
  return path || '/';
}

/** Reload only when the current page is within the affected route list. */
export function reloadForHmrRoutes(routes?: string[]): void {
  if (typeof window === 'undefined') return;
  if (Array.isArray(routes) && routes.length > 0) {
    const current = normaliseHmrRoute(window.location.pathname);
    const matches = routes.some(
      (route) => normaliseHmrRoute(route) === current
    );
    if (!matches) return;
  }
  window.location.reload();
}

/**
 * Connects the development server's HMR notifications to Rspack's hot
 * runtime. If a hot update cannot be applied cleanly, falls back to the
 * route-scoped reload used before HMR support existed.
 */
export function setupBatfishHmr(options: BatfishHmrSetupOptions): void {
  if (typeof window === 'undefined' || !options.hot) return;
  const hot = options.hot;
  if (typeof hot.check !== 'function') return;
  const check = hot.check.bind(hot);

  let pending: BatfishHmrPayload | null = null;
  let running = false;

  const run = async (): Promise<void> => {
    if (running) return;
    running = true;
    while (pending) {
      const payload = pending;
      pending = null;
      try {
        const status = typeof hot.status === 'function' ? hot.status() : 'idle';
        if (status !== 'idle') {
          throw new Error(
            `Hot Module Replacement runtime status is "${status}".`
          );
        }
        const result = await check(true);
        if (result === null) {
          // No hot update was emitted for the current runtime hash (for
          // example an HTML-only change). Reload affected routes instead.
          reloadForHmrRoutes(payload.routes);
          break;
        }
        await options.refresh();
      } catch (error) {
        console.warn(
          '[Batfish] Hot update could not be applied; reloading the affected page.',
          error
        );
        reloadForHmrRoutes(payload.routes);
        break;
      }
    }
    running = false;
  };

  (window as any).__batfishHmrHandler = (raw: unknown) => {
    if (!raw || typeof raw !== 'object') return;
    const data = raw as Record<string, unknown>;
    pending = {
      hash: typeof data.hash === 'string' ? data.hash : undefined,
      routes: Array.isArray(data.routes)
        ? data.routes.filter(
            (route): route is string => typeof route === 'string'
          )
        : undefined
    };
    run();
  };
}
