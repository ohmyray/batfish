import { prefixUrl, isUrlPrefixed } from './prefix-url';

const ALL_PATHS = '*';
const startListeners = {
  [ALL_PATHS]: []
};
const endListeners = {
  [ALL_PATHS]: []
};

function normalizePathname(pathname: string) {
  if (pathname !== ALL_PATHS && !isUrlPrefixed(pathname)) {
    pathname = prefixUrl(pathname);
  }
  return pathname.replace(/\/$/, '');
}

function addListener(
  pathnameOrListener: any,
  maybeListener: any,
  registry: any,
  remover: any
) {
  let listener;
  let pathname;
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
  registry[pathname].push(listener || noop);
  return () => remover(pathname, listener);
}

function removeListener(
  pathnameOrListener: any,
  maybeListener: any,
  registry: any
) {
  let listener;
  let pathname;
  if (typeof pathnameOrListener === 'function' || !pathnameOrListener) {
    listener = pathnameOrListener;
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

export function invokeCallbacks(nextPathname: string, registery: any) {
  nextPathname = normalizePathname(nextPathname);
  let promisesToKeep = [Promise.resolve()];
  if (registery[nextPathname]) {
    registery[nextPathname].forEach((callback: any) => {
      promisesToKeep.push(Promise.resolve(callback(nextPathname)));
    });
  }
  registery[ALL_PATHS].forEach((callback: any) => {
    promisesToKeep.push(Promise.resolve(callback(nextPathname)));
  });
  return Promise.all(promisesToKeep);
}

export function addRouteChangeStartListener(
  pathnameOrListener: any,
  maybeListener: any
) {
  return addListener(
    pathnameOrListener,
    maybeListener,
    startListeners,
    removeRouteChangeStartListener
  );
}

export function removeRouteChangeStartListener(
  pathnameOrListener: any,
  maybeListener: any
) {
  removeListener(pathnameOrListener, maybeListener, startListeners);
}

export function addRouteChangeEndListener(
  pathnameOrListener: any,
  maybeListener: any
) {
  return addListener(
    pathnameOrListener,
    maybeListener,
    endListeners,
    removeRouteChangeEndListener
  );
}

export function removeRouteChangeEndListener(
  pathnameOrListener: any,
  maybeListener: any
) {
  removeListener(pathnameOrListener, maybeListener, endListeners);
}

export function _invokeRouteChangeStartCallbacks(nextPathname: string) {
  return invokeCallbacks(nextPathname, startListeners);
}

export function _invokeRouteChangeEndCallbacks(nextPathname: string) {
  return invokeCallbacks(nextPathname, endListeners);
}

function noop() {}
