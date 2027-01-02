export const DEV_OVERLAY_EVENT = 'batfish:dev-overlay';
export const DEV_OVERLAY_WAIT_MS = 5000;

const CHUNK_RELOAD_STORAGE_PREFIX = 'batfish:chunk-reload:';
const CHUNK_RELOAD_COOLDOWN_MS = 10000;

export interface DevOverlayRecovery {
  promise: Promise<void>;
  cancel: () => void;
}

function errorText(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (typeof error !== 'object') return String(error);
  const value = error as { name?: unknown; message?: unknown };
  return [value.name, value.message]
    .filter((part): part is string => typeof part === 'string' && part !== '')
    .join(' ');
}

/**
 * Detect errors raised when a lazy route chunk cannot be fetched or compiled.
 * Rspack/webpack report "Loading chunk <name> failed", while browsers and
 * other bundlers use slightly different messages for failed dynamic imports.
 */
export function isChunkLoadError(error: unknown): boolean {
  return /(?:ChunkLoadError|Loading (?:CSS )?chunk\b[\s\S]*failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS)/i.test(
    errorText(error)
  );
}

function hasDevOverlay(win: any): boolean {
  const doc = win && win.document;
  if (!doc) return false;
  try {
    const root = doc.documentElement;
    if (
      root &&
      root.classList &&
      typeof root.classList.contains === 'function'
    ) {
      if (root.classList.contains('batfish-dev-error')) return true;
    }
    if (
      typeof doc.getElementById === 'function' &&
      doc.getElementById('batfish-dev-overlay')
    ) {
      return true;
    }
  } catch {}
  return false;
}

/**
 * In development a failed route chunk usually means the lazy page failed to
 * compile while a compile-error overlay is shown (or is about to be shown).
 * Wait for the overlay to become visible and then clear before retrying the
 * route load. If no overlay appears, reject with the original error.
 */
export function waitForDevOverlayRecovery(
  win: any,
  originalError: unknown
): DevOverlayRecovery {
  let cancel = () => {};
  const promise = new Promise<void>((resolve, reject) => {
    let finished = false;
    let timer: any;
    let seenVisible = hasDevOverlay(win);

    const clearTimer = () => {
      if (timer === undefined) return;
      if (typeof win.clearTimeout === 'function') {
        win.clearTimeout(timer);
      } else {
        clearTimeout(timer);
      }
      timer = undefined;
    };
    const cleanup = () => {
      clearTimer();
      if (typeof win.removeEventListener === 'function') {
        win.removeEventListener(DEV_OVERLAY_EVENT, onOverlay);
      }
    };
    const complete = (error?: unknown) => {
      if (finished) return;
      finished = true;
      cleanup();
      if (error === undefined) {
        resolve();
      } else {
        reject(error);
      }
    };
    const onOverlay = (event: any) => {
      const visible = Boolean(event && event.detail && event.detail.visible);
      if (visible) {
        seenVisible = true;
        clearTimer();
        return;
      }
      if (seenVisible) complete();
    };

    cancel = () => complete(originalError);
    if (typeof win.addEventListener !== 'function') {
      complete(originalError);
      return;
    }
    win.addEventListener(DEV_OVERLAY_EVENT, onOverlay);
    if (seenVisible) return;
    const schedule =
      typeof win.setTimeout === 'function'
        ? (handler: () => void, delay: number) => win.setTimeout(handler, delay)
        : (handler: () => void, delay: number) => setTimeout(handler, delay);
    timer = schedule(() => {
      timer = undefined;
      if (seenVisible) return;
      if (hasDevOverlay(win)) {
        seenVisible = true;
        return;
      }
      complete(originalError);
    }, DEV_OVERLAY_WAIT_MS);
  });
  return { promise, cancel };
}

/**
 * Recover from a stale production page chunk by hard-navigating to the target
 * URL once. A cooldown stored in sessionStorage prevents reload loops when
 * the target cannot load its own assets either.
 */
export function reloadForChunkLoadError(win: any, url: string): boolean {
  if (
    !win ||
    !win.location ||
    typeof win.location.assign !== 'function' ||
    typeof url !== 'string' ||
    !url
  ) {
    return false;
  }
  let storage: any;
  try {
    storage = win.sessionStorage;
  } catch {
    return false;
  }
  if (!storage) return false;
  const key = `${CHUNK_RELOAD_STORAGE_PREFIX}${url}`;
  const now = Date.now();
  try {
    const raw = storage.getItem(key);
    const last = raw === null || raw === undefined ? 0 : Number(raw);
    if (
      Number.isFinite(last) &&
      last > 0 &&
      now - last < CHUNK_RELOAD_COOLDOWN_MS
    ) {
      return false;
    }
    storage.setItem(key, String(now));
  } catch {
    return false;
  }
  win.location.assign(url);
  return true;
}
