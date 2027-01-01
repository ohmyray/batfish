import { renderHtmlPageVue } from '../../../packages/webpack/src/render/render-html-page-vue';

let mockHeadState: Record<string, any> = {};

vi.mock('../../../packages/webpack/src/vue/create-vue-root', async () => {
  const { h } = await import('vue');
  return {
    createBatfishVueRoot: vi.fn(({ headState }: any) => {
      Object.assign(headState, mockHeadState);
      return {
        component: { render: () => h('main', 'Vue body') },
        headState
      };
    })
  };
});

function renderWithFrontMatter(frontMatter: Record<string, any> = {}) {
  return renderHtmlPageVue({
    route: {
      path: '/',
      getPage: async () => ({
        component: { render: () => null },
        props: { frontMatter }
      })
    } as any,
    inlineJsScripts: '',
    css: '',
    appendToBody: [],
    spa: false
  });
}

describe('renderHtmlPageVue', () => {
  beforeEach(() => {
    mockHeadState = {};
  });

  test('marks SSR head tags and adds the front matter description fallback', async () => {
    mockHeadState = {
      title: 'Hook title',
      htmlAttributes: { lang: 'zh' },
      bodyAttributes: { 'data-theme': 'dark' },
      meta: [{ name: 'viewport', content: 'width=device-width' }],
      link: [{ rel: 'canonical', href: 'https://example.com/a' }]
    };

    const html = await renderWithFrontMatter({
      title: 'Front matter title',
      description: 'Front matter description'
    });

    expect(html).toContain('<html lang="zh">');
    expect(html).toContain('<body data-theme="dark">');
    expect(html).toContain('<title>Hook title</title>');
    expect(html).toContain(
      '<meta name="viewport" content="width=device-width" data-batfish-vue-head="">'
    );
    expect(html).toContain(
      '<meta name="description" content="Front matter description" data-batfish-vue-head="">'
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://example.com/a" data-batfish-vue-head="">'
    );
    expect(html.match(/name="description"/g)).toHaveLength(1);
  });

  test('prefers the hook description, falls back to the front matter title, and defaults lang to en', async () => {
    mockHeadState = {
      title: '',
      htmlAttributes: {},
      bodyAttributes: {},
      meta: [{ name: 'description', content: 'Hook description' }],
      link: []
    };

    const html = await renderWithFrontMatter({
      title: 'Front matter title',
      description: 'Front matter description'
    });

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<body>');
    expect(html).toContain('<title>Front matter title</title>');
    expect(html).toContain(
      '<meta name="description" content="Hook description" data-batfish-vue-head="">'
    );
    expect(html).not.toContain('Front matter description');
    expect(html.match(/name="description"/g)).toHaveLength(1);
  });
});
