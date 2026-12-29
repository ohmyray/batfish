import { prefixUrl, isUrlPrefixed } from './prefix-url';

const ALL_PATHS = '*';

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

export function _invokeRouteChangeStartCallbacks(
  nextPathname: string
): Promise<void[]> {
  return invokeCallbacks(nextPathname, startListeners);
}

export function _invokeRouteChangeEndCallbacks(
  nextPathname: string
): Promise<void[]> {
  return invokeCallbacks(nextPathname, endListeners);
}

const noop: RouteChangeListener = () => {};
