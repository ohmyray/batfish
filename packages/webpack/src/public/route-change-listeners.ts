import { prefixUrl, isUrlPrefixed } from './prefix-url';

const ALL_PATHS = '*';

/** Callback invoked when a client-side route change starts or ends. */
export type RouteChangeListener = (pathname: string) => void | Promise<void>;
type ListenerRegistry = Record<string, RouteChangeListener[]>;

const startListeners: ListenerRegistry = {
  [ALL_PATHS]: []
};
const endListeners: ListenerRegistry = {
  [ALL_PATHS]: []
};

function normalizePathname(pathname: string) {
  let normalized = pathname;
  if (normalized !== ALL_PATHS && !isUrlPrefixed(normalized)) {
    normalized = prefixUrl(normalized);
  }
  return normalized.replace(/\/$/, '');
}

function addListener(
  pathnameOrListener: string | RouteChangeListener,
  maybeListener: RouteChangeListener | undefined,
  registry: ListenerRegistry,
  remover: (pathname: string, listener: RouteChangeListener) => void
) {
  let listener: RouteChangeListener | undefined;
  let pathname: string;
  if (typeof pathnameOrListener === 'function') {
    listener = pathnameOrListener;
    pathname = ALL_PATHS;
  } else {
    listener = maybeListener;
    pathname = pathnameOrListener;
  }
  pathname = normalizePathname(pathname);
  if (!registry[pathname]) {
    registry[pathname] = [];
  }
  const registered = listener || noop;
  registry[pathname].push(registered);
  return () => remover(pathname, registered);
}

function removeListener(
  pathnameOrListener: string | RouteChangeListener | undefined,
  maybeListener: RouteChangeListener | undefined,
  registry: ListenerRegistry
) {
  let listener: RouteChangeListener | undefined;
  let pathname: string;
  if (typeof pathnameOrListener === 'function') {
    listener = pathnameOrListener;
    pathname = ALL_PATHS;
  } else if (!pathnameOrListener) {
    listener = undefined;
    pathname = ALL_PATHS;
  } else {
    listener = maybeListener;
    pathname = pathnameOrListener;
  }
  pathname = normalizePathname(pathname);
  if (!listener) {
    registry[pathname] = [];
    return;
  }
  const listeners = registry[pathname];
  for (let i = 0, l = listeners.length; i < l; i++) {
    if (listeners[i] === listener) {
      listeners.splice(i, 1);
      return;
    }
  }
}

/** @internal */
export function invokeCallbacks(
  nextPathname: string,
  registery: ListenerRegistry
): Promise<void[]> {
  nextPathname = normalizePathname(nextPathname);
  const promisesToKeep: Promise<void>[] = [Promise.resolve()];
  if (registery[nextPathname]) {
    registery[nextPathname].forEach((callback) => {
      promisesToKeep.push(Promise.resolve(callback(nextPathname)));
    });
  }
  registery[ALL_PATHS].forEach((callback) => {
    promisesToKeep.push(Promise.resolve(callback(nextPathname)));
  });
  return Promise.all(promisesToKeep);
}

/**
 * Register a listener invoked immediately before the incoming page chunk
 * starts downloading.
 *
 * If `pathname` is provided, only route changes to that pathname invoke the
 * listener; otherwise all route changes invoke it. The listener receives the
 * incoming pathname. Returning a promise delays rendering of the next page
 * until the promise resolves, which is useful for loading spinners or loading
 * data before switching pages.
 *
 * @param pathname - Optional pathname to filter route changes.
 * @param listener - Listener invoked with the incoming pathname.
 * @returns {() => void} A function that removes this listener.
 * @example
 * ```ts
 * import { addRouteChangeStartListener } from '@israyyo/batfish/modules/route-change-listeners';
 *
 * const remove = addRouteChangeStartListener((pathname) => {
 *   console.log('Navigating to', pathname);
 * });
 * remove();
 * ```
 */
export function addRouteChangeStartListener(
  listener: RouteChangeListener
): () => void;
export function addRouteChangeStartListener(
  pathname: string,
  listener: RouteChangeListener
): () => void;
export function addRouteChangeStartListener(
  pathnameOrListener: string | RouteChangeListener,
  maybeListener?: RouteChangeListener
): () => void {
  return addListener(
    pathnameOrListener,
    maybeListener,
    startListeners,
    removeRouteChangeStartListener
  );
}

/**
 * Remove one or more route-change start listeners.
 *
 * If `pathname` is provided, only listeners for that path are removed;
 * otherwise all matching listeners are removed. When no `listener` is
 * provided, all listeners for the matched path are cleared.
 *
 * @param pathname - Optional pathname to filter listener removal.
 * @param listener - Optional specific listener to remove.
 */
export function removeRouteChangeStartListener(
  listener?: RouteChangeListener
): void;
export function removeRouteChangeStartListener(
  pathname: string,
  listener?: RouteChangeListener
): void;
export function removeRouteChangeStartListener(
  pathnameOrListener?: string | RouteChangeListener,
  maybeListener?: RouteChangeListener
): void {
  removeListener(pathnameOrListener, maybeListener, startListeners);
}

/**
 * Register a listener invoked immediately after the incoming page renders.
 *
 * The page chunk has downloaded, start listeners have run, the URL has
 * changed, and the page has rendered. Return values from the listener do not
 * affect rendering. Parameters and return value are equivalent to
 * {@link addRouteChangeStartListener}.
 *
 * @param pathname - Optional pathname to filter route changes.
 * @param listener - Listener invoked with the incoming pathname.
 * @returns {() => void} A function that removes this particular listener.
 */
export function addRouteChangeEndListener(
  listener: RouteChangeListener
): () => void;
export function addRouteChangeEndListener(
  pathname: string,
  listener: RouteChangeListener
): () => void;
export function addRouteChangeEndListener(
  pathnameOrListener: string | RouteChangeListener,
  maybeListener?: RouteChangeListener
): () => void {
  return addListener(
    pathnameOrListener,
    maybeListener,
    endListeners,
    removeRouteChangeEndListener
  );
}

/**
 * Remove one or more route-change end listeners.
 *
 * Parameters and behavior are equivalent to
 * {@link removeRouteChangeStartListener}.
 *
 * @param pathname - Optional pathname to filter listener removal.
 * @param listener - Optional specific listener to remove.
 */
export function removeRouteChangeEndListener(
  listener?: RouteChangeListener
): void;
export function removeRouteChangeEndListener(
  pathname: string,
  listener?: RouteChangeListener
): void;
export function removeRouteChangeEndListener(
  pathnameOrListener?: string | RouteChangeListener,
  maybeListener?: RouteChangeListener
): void {
  removeListener(pathnameOrListener, maybeListener, endListeners);
}

/** @internal */
export function _invokeRouteChangeStartCallbacks(
  nextPathname: string
): Promise<void[]> {
  return invokeCallbacks(nextPathname, startListeners);
}

/** @internal */
export function _invokeRouteChangeEndCallbacks(
  nextPathname: string
): Promise<void[]> {
  return invokeCallbacks(nextPathname, endListeners);
}

const noop: RouteChangeListener = () => {};
