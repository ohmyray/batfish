export interface BatfishHotRuntime {
  accept?: (...args: any[]) => void;
  check?: (apply: boolean) => Promise<any> | null;
  status?: () => string;
}

// Replaced by webpack/Rspack with the runtime's current compilation hash.
declare const __webpack_hash__: string | undefined;

function readRuntimeHash(): string {
  try {
    return typeof __webpack_hash__ === 'string' ? __webpack_hash__ : '';
  } catch {
    return '';
  }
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
      let reloaded = false;
      try {
        let appliedUpdates = 0;
        while (true) {
          const status =
            typeof hot.status === 'function' ? hot.status() : 'idle';
          if (status !== 'idle') {
            throw new Error(
              `Hot Module Replacement runtime status is "${status}".`
            );
          }
          const runtimeHashBefore = readRuntimeHash();
          const result = await check(true);
          const runtimeHashAfter = readRuntimeHash();
          if (result === null) {
            // No hot update was emitted for the current runtime hash (for
            // example an HTML-only change). Reload affected routes instead.
            reloadForHmrRoutes(payload.routes);
            reloaded = true;
            break;
          }
          // Several lazy compilations can finish back-to-back while other
          // pages trigger them. Each check applies one hot-update step, so
          // keep stepping until this runtime reaches the hash from the
          // notification instead of refreshing against an older chunk graph.
          if (
            payload.hash &&
            runtimeHashAfter &&
            runtimeHashAfter !== payload.hash
          ) {
            if (runtimeHashAfter !== runtimeHashBefore && appliedUpdates < 20) {
              appliedUpdates += 1;
              continue;
            }
            reloadForHmrRoutes(payload.routes);
            reloaded = true;
            break;
          }
          await options.refresh();
          break;
        }
        if (reloaded) break;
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

  // A freshly loaded page can finish fetching its entry scripts before its
  // SSE connection is established. If a fast lazy-compilation update lands
  // in that gap, the page would otherwise wait forever for a chunk update it
  // missed. Reload once when the server's current build hash is newer than
  // the runtime executing in this document.
  const reloadIfBuildHashDiffers = (serverHash: unknown) => {
    if (typeof serverHash !== 'string' || !serverHash) return;
    const runtimeHash = readRuntimeHash();
    if (runtimeHash && runtimeHash !== serverHash) {
      reloadForHmrRoutes();
    }
  };
  (window as any).__batfishServerHashHandler = reloadIfBuildHashDiffers;
  const initialServerHash = (window as any).__batfishServerHash;
  if (typeof initialServerHash === 'string' && initialServerHash) {
    reloadIfBuildHashDiffers(initialServerHash);
  }
}
