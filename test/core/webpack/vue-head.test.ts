import { createSSRApp, defineComponent, h, provide } from 'vue';
import { renderToString } from '@vue/server-renderer';
import {
  applyHeadToDocument,
  useBatfishHead
} from '../../../packages/webpack/src/public/vue-head';
import {
  BATFISH_VUE_HEAD_KEY,
  createInitialVueHeadState
} from '../../../packages/webpack/src/vue/head-state';

class FakeElement {
  tagName: string;
  attributes = new Map<string, string>();
  constructor(tagName: string) {
    this.tagName = tagName;
  }
  setAttribute(key: string, value: string) {
    this.attributes.set(key, String(value));
  }
  getAttribute(key: string) {
    return this.attributes.has(key) ? this.attributes.get(key) : null;
  }
  removeAttribute(key: string) {
    this.attributes.delete(key);
  }
}

function createFakeDocument(options: { initialHead?: FakeElement[] } = {}) {
  const head = new FakeElement('head');
  const headChildren = [...(options.initialHead || [])];
  const html = new FakeElement('html');
  const body = new FakeElement('body');
  let title = '';
  const document = {
    get title() {
      return title;
    },
    set title(value: string) {
      title = value;
    },
    documentElement: html,
    body,
    head,
    querySelectorAll(selector: string) {
      if (selector !== '[data-batfish-vue-head]') return [];
      return headChildren
        .filter((element) => element.attributes.has('data-batfish-vue-head'))
        .map((element) => ({
          remove() {
            const index = headChildren.indexOf(element);
            if (index >= 0) headChildren.splice(index, 1);
          }
        }));
    },
    createElement(tagName: string) {
      return new FakeElement(tagName);
    }
  };
  (head as any).appendChild = (element: FakeElement) => {
    headChildren.push(element);
    return element;
  };
  return { document, headChildren, html, body };
}

function metaElement(
  name: string,
  content: string,
  marked = true
): FakeElement {
  const element = new FakeElement('meta');
  element.setAttribute('name', name);
  element.setAttribute('content', content);
  if (marked) element.setAttribute('data-batfish-vue-head', '');
  return element;
}

function linkElement(rel: string, href: string): FakeElement {
  const element = new FakeElement('link');
  element.setAttribute('rel', rel);
  element.setAttribute('href', href);
  element.setAttribute('data-batfish-vue-head', '');
  return element;
}

function snapshotHead(headChildren: FakeElement[]) {
  return headChildren.map((element) => {
    const attrs: Record<string, string> = {};
    element.attributes.forEach((value, key) => {
      attrs[key] = value;
    });
    return { tagName: element.tagName, attrs };
  });
}

describe('applyHeadToDocument', () => {
  const originalDocument = (globalThis as any).document;

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as any).document;
    } else {
      (globalThis as any).document = originalDocument;
    }
  });

  test('replaces marked SSR tags without duplicating them', () => {
    const { document, headChildren, html, body } = createFakeDocument({
      initialHead: [
        metaElement('description', 'SSR description'),
        metaElement('viewport', 'width=device-width'),
        linkElement('canonical', 'https://example.com/ssr')
      ]
    });
    html.setAttribute('lang', 'zh');
    body.setAttribute('data-theme', 'dark');
    (globalThis as any).document = document;

    applyHeadToDocument({
      title: 'Page A',
      htmlAttributes: { lang: 'zh', dir: 'ltr' },
      bodyAttributes: { 'data-theme': 'dark' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Description A' }
      ],
      link: [{ rel: 'canonical', href: 'https://example.com/a' }]
    });

    expect(document.title).toBe('Page A');
    expect(html.getAttribute('lang')).toBe('zh');
    expect(html.getAttribute('dir')).toBe('ltr');
    expect(body.getAttribute('data-theme')).toBe('dark');
    expect(snapshotHead(headChildren)).toEqual([
      {
        tagName: 'meta',
        attrs: {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1',
          'data-batfish-vue-head': ''
        }
      },
      {
        tagName: 'meta',
        attrs: {
          name: 'description',
          content: 'Description A',
          'data-batfish-vue-head': ''
        }
      },
      {
        tagName: 'link',
        attrs: {
          rel: 'canonical',
          href: 'https://example.com/a',
          'data-batfish-vue-head': ''
        }
      }
    ]);
  });

  test('removes stale html/body attributes and head tags when the next page omits them', () => {
    const { document, headChildren, html, body } = createFakeDocument();
    html.setAttribute('data-keep', 'html');
    body.setAttribute('class', 'site');
    (globalThis as any).document = document;

    applyHeadToDocument({
      title: 'Page A',
      htmlAttributes: { lang: 'zh', dir: 'ltr' },
      bodyAttributes: { 'data-theme': 'dark', 'data-density': 'compact' },
      meta: [
        { name: 'viewport', content: 'width=device-width' },
        { name: 'description', content: 'Description A' }
      ],
      link: [{ rel: 'canonical', href: 'https://example.com/a' }]
    });
    expect(headChildren).toHaveLength(3);

    applyHeadToDocument({
      title: 'Page B',
      htmlAttributes: {},
      bodyAttributes: {},
      meta: [{ name: 'description', content: 'Description B' }],
      link: []
    });

    expect(document.title).toBe('Page B');
    expect(html.getAttribute('lang')).toBe('en');
    expect(html.getAttribute('dir')).toBeNull();
    expect(html.getAttribute('data-keep')).toBe('html');
    expect(body.getAttribute('data-theme')).toBeNull();
    expect(body.getAttribute('data-density')).toBeNull();
    expect(body.getAttribute('class')).toBe('site');
    expect(snapshotHead(headChildren)).toEqual([
      {
        tagName: 'meta',
        attrs: {
          name: 'description',
          content: 'Description B',
          'data-batfish-vue-head': ''
        }
      }
    ]);

    applyHeadToDocument({
      title: 'Page A',
      htmlAttributes: { lang: 'zh', dir: 'ltr' },
      bodyAttributes: { 'data-theme': 'dark' },
      meta: [
        { name: 'viewport', content: 'width=device-width' },
        { name: 'description', content: 'Description A' }
      ],
      link: [{ rel: 'canonical', href: 'https://example.com/a' }]
    });
    expect(html.getAttribute('lang')).toBe('zh');
    expect(html.getAttribute('dir')).toBe('ltr');
    expect(body.getAttribute('data-theme')).toBe('dark');
    expect(headChildren).toHaveLength(3);
  });

  test('does nothing when document is unavailable', () => {
    delete (globalThis as any).document;
    expect(() =>
      applyHeadToDocument({
        title: 'SSR only',
        meta: [{ name: 'description', content: 'SSR' }]
      })
    ).not.toThrow();
  });
});

describe('useBatfishHead SSR precedence', () => {
  test('lets a page hook override a nested layout hook', async () => {
    const state = createInitialVueHeadState();
    const Layout = defineComponent({
      setup() {
        useBatfishHead(() => ({
          title: 'Layout title',
          htmlAttributes: { lang: 'en' },
          meta: [
            { name: 'description', content: 'Layout description' },
            { name: 'layout', content: 'true' }
          ]
        }));
        return () => h('div', 'layout body');
      }
    });
    const Page = defineComponent({
      setup() {
        useBatfishHead(() => ({
          title: 'Page title',
          htmlAttributes: { lang: 'zh' },
          meta: [{ name: 'description', content: 'Page description' }]
        }));
        return () => h(Layout);
      }
    });
    const Root = defineComponent({
      setup() {
        provide(BATFISH_VUE_HEAD_KEY, state);
        return () => h(Page);
      }
    });
    const app = createSSRApp(Root);
    const html = await renderToString(app);

    expect(html).toContain('layout body');
    expect(state.title).toBe('Page title');
    expect(state.htmlAttributes).toEqual({ lang: 'zh' });
    expect(state.meta).toEqual([
      { name: 'description', content: 'Page description' }
    ]);
  });

  test('uses a layout hook when the page does not call useBatfishHead', async () => {
    const state = createInitialVueHeadState();
    const Layout = defineComponent({
      setup() {
        useBatfishHead(() => ({ title: 'Layout title' }));
        return () => h('div', 'layout only');
      }
    });
    const Page = defineComponent({
      setup() {
        return () => h(Layout);
      }
    });
    const Root = defineComponent({
      setup() {
        provide(BATFISH_VUE_HEAD_KEY, state);
        return () => h(Page);
      }
    });
    const app = createSSRApp(Root);
    await renderToString(app);

    expect(state.title).toBe('Layout title');
    expect(state.meta).toEqual([]);
  });
});
