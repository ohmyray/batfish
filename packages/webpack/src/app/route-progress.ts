export interface RouteProgressController {
  start(): void;
  done(): void;
  destroy(): void;
}

const SHOW_DELAY_MS = 100;
const MIN_VISIBLE_MS = 240;
const EXIT_DURATION_MS = 180;
const GROW_DURATION_MS = 520;

/**
 * Lightweight top-of-page progress indicator for client-side route changes.
 * It only appears when a navigation takes longer than SHOW_DELAY_MS, so
 * prefetched or instant transitions never flash.
 */
export function createRouteProgress(
  doc: Document = document
): RouteProgressController {
  const win = doc.defaultView;
  let element: HTMLDivElement | null = null;
  let active = false;
  let visible = false;
  let showTimer = 0;
  let finishTimer = 0;
  let exitTimer = 0;
  let shownAt = 0;

  const clearTimer = (timer: number) => {
    if (timer && win) win.clearTimeout(timer);
  };

  const ensureElement = (): HTMLDivElement => {
    if (element && element.isConnected) return element;
    const nextElement = doc.createElement('div');
    nextElement.className = 'batfish-route-progress';
    nextElement.setAttribute('aria-hidden', 'true');
    const style = nextElement.style;
    style.position = 'fixed';
    style.top = '0';
    style.left = '0';
    style.width = '100%';
    style.height = '2px';
    style.pointerEvents = 'none';
    style.zIndex = '2147483647';
    style.background =
      'var(--batfish-route-progress-color, linear-gradient(90deg, #3e6b9c, #8b5cf6))';
    style.transformOrigin = '0 50%';
    style.transform = 'scaleX(0)';
    style.opacity = '0';
    style.transition = 'none';
    style.willChange = 'transform, opacity';
    (doc.body || doc.documentElement).appendChild(nextElement);
    element = nextElement;
    return nextElement;
  };

  const grow = () => {
    if (!element) return;
    const el = element;
    el.style.transition = 'none';
    el.style.transform = 'scaleX(0.08)';
    el.style.opacity = '1';
    // Force a style flush so the next transition starts from the sliver.
    void el.offsetWidth;
    el.style.transition = `transform ${GROW_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out`;
    el.style.transform = 'scaleX(0.78)';
  };

  const show = () => {
    showTimer = 0;
    if (!active) return;
    const el = ensureElement();
    el.classList.add('is-visible');
    visible = true;
    shownAt = Date.now();
    grow();
  };

  const finish = () => {
    finishTimer = 0;
    if (!element || !visible) return;
    const el = element;
    el.style.transition = `transform 160ms ease-out, opacity ${EXIT_DURATION_MS}ms ease-out`;
    el.style.transform = 'scaleX(1)';
    el.style.opacity = '0';
    exitTimer = win
      ? win.setTimeout(() => {
          exitTimer = 0;
          visible = false;
          el.style.transition = 'none';
          el.style.transform = 'scaleX(0)';
          el.style.opacity = '0';
          el.classList.remove('is-visible');
        }, EXIT_DURATION_MS + 20)
      : 0;
  };

  const start = () => {
    clearTimer(showTimer);
    clearTimer(finishTimer);
    clearTimer(exitTimer);
    showTimer = 0;
    finishTimer = 0;
    exitTimer = 0;
    active = true;
    if (visible) {
      shownAt = Date.now();
      grow();
      return;
    }
    if (!win) return;
    showTimer = win.setTimeout(show, SHOW_DELAY_MS);
  };

  const done = () => {
    if (!active) return;
    active = false;
    if (!visible) {
      clearTimer(showTimer);
      showTimer = 0;
      return;
    }
    if (!win) {
      finish();
      return;
    }
    const elapsed = Date.now() - shownAt;
    const remaining = Math.max(0, MIN_VISIBLE_MS - elapsed);
    finishTimer = win.setTimeout(finish, remaining);
  };

  const destroy = () => {
    active = false;
    visible = false;
    clearTimer(showTimer);
    clearTimer(finishTimer);
    clearTimer(exitTimer);
    showTimer = 0;
    finishTimer = 0;
    exitTimer = 0;
    if (element) {
      element.remove();
      element = null;
    }
  };

  return { start, done, destroy };
}
