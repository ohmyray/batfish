/**
 * @vitest-environment jsdom
 */
import {
  getPrefetchablePathname,
  setupLinkPrefetch
} from '../../../packages/webpack/src/app/routing/prefetch-links';

function createAnchor(attributes: Record<string, string>, html?: string) {
  const anchor = document.createElement('a');
  for (const [name, value] of Object.entries(attributes)) {
    anchor.setAttribute(name, value);
  }
  if (html) anchor.innerHTML = html;
  document.body.appendChild(anchor);
  return anchor;
}

describe('link prefetching', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  test('resolves same-origin internal links', () => {
    const anchor = createAnchor({ href: '/configuration/' });
    expect(getPrefetchablePathname(anchor)).toBe('/configuration/');
    anchor.href = '/nested/page/?x=1#section';
    expect(getPrefetchablePathname(anchor)).toBe('/nested/page/');
  });

  test('skips links that should use default browser behavior', () => {
    const cases: Array<Record<string, string>> = [
      { href: 'https://example.com/external/' },
      { href: '/file.pdf', download: '' },
      { href: '/blank/', target: '_blank' },
      { href: '#section' },
      { href: 'mailto:hello@example.com' },
      { href: 'tel:+10000000000' },
      { href: '/external/', rel: 'external' }
    ];
    for (const attrs of cases) {
      const anchor = createAnchor(attrs);
      expect(getPrefetchablePathname(anchor)).toBeNull();
    }
  });

  test('skips links inside a no-hijack container', () => {
    const container = document.createElement('div');
    container.setAttribute('data-batfish-no-hijack', '');
    const anchor = document.createElement('a');
    anchor.setAttribute('href', '/no-prefetch/');
    container.appendChild(anchor);
    document.body.appendChild(container);
    expect(getPrefetchablePathname(anchor)).toBeNull();
  });

  test('prefetches on pointer, focus, and touch intent and cleans up', () => {
    const anchor = createAnchor({ href: '/target/' }, '<span>Target</span>');
    const child = anchor.firstElementChild as HTMLElement;
    const paths: string[] = [];
    const cleanup = setupLinkPrefetch((pathname) => paths.push(pathname));

    child.dispatchEvent(new Event('pointerover', { bubbles: true }));
    child.dispatchEvent(new Event('focusin', { bubbles: true }));
    anchor.dispatchEvent(new Event('touchstart', { bubbles: true }));
    expect(paths).toEqual(['/target/', '/target/', '/target/']);

    cleanup();
    child.dispatchEvent(new Event('pointerover', { bubbles: true }));
    expect(paths).toHaveLength(3);
  });

  test('ignores non-link event targets', () => {
    const div = document.createElement('div');
    document.body.appendChild(div);
    const onPrefetch = vi.fn();
    const cleanup = setupLinkPrefetch(onPrefetch);
    div.dispatchEvent(new Event('pointerover', { bubbles: true }));
    expect(onPrefetch).not.toHaveBeenCalled();
    cleanup();
  });
});
