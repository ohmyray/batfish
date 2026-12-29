const PREFETCH_EVENTS = ['pointerover', 'focusin', 'touchstart'] as const;
const NO_PREFETCH_ATTRIBUTE = 'data-batfish-no-hijack';

function findAnchor(target: EventTarget | null): HTMLAnchorElement | null {
  let node = target as Node | null;
  while (node) {
    if (node.nodeType === 1) {
      const element = node as HTMLElement;
      if (
        element.nodeName.toLowerCase() === 'a' &&
        (element as HTMLAnchorElement).href
      ) {
        return element as HTMLAnchorElement;
      }
    }
    node = node.parentNode;
  }
  return null;
}

/**
 * Return the same-origin pathname for a link that Batfish's router can
 * safely prefetch, or `null` when the link should be left alone.
 */
export function getPrefetchablePathname(
  anchor: HTMLAnchorElement
): string | null {
  if (!anchor.href) return null;
  if (anchor.hasAttribute('download')) return null;
  if (anchor.getAttribute('rel') === 'external') return null;
  if (anchor.getAttribute('target') === '_blank') return null;

  const rawHref = anchor.getAttribute('href') || '';
  if (rawHref.startsWith('#')) return null;
  if (/^(?:mailto|tel):/i.test(rawHref)) return null;
  if (anchor.closest?.(`[${NO_PREFETCH_ATTRIBUTE}]`)) return null;

  let url: URL;
  try {
    url = new URL(anchor.href);
  } catch {
    return null;
  }

  const win = anchor.ownerDocument?.defaultView;
  if (!win) return null;
  if (url.origin !== win.location.origin) return null;

  return url.pathname;
}

/**
 * Prefetch page chunks when a visitor shows intent to follow an internal link
 * (pointer hover, keyboard focus, or touch start). Returns a cleanup function.
 */
export function setupLinkPrefetch(
  onPrefetch: (pathname: string) => void,
  root: Document | HTMLElement = document
): () => void {
  const handler = (event: Event) => {
    const anchor = findAnchor(event.target);
    if (!anchor) return;
    const pathname = getPrefetchablePathname(anchor);
    if (!pathname) return;
    onPrefetch(pathname);
  };

  for (const eventName of PREFETCH_EVENTS) {
    root.addEventListener(eventName, handler, { passive: true });
  }

  return () => {
    for (const eventName of PREFETCH_EVENTS) {
      root.removeEventListener(eventName, handler);
    }
  };
}
