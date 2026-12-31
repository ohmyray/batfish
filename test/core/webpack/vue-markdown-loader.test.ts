import vueMarkdownLoader from '../../../packages/core/src/webpack/loaders/vue-markdown-loader';

function runLoader(source: string, options: any = {}): string {
  const context = {
    resourcePath: '/fake/page.md',
    query: options
  };
  return vueMarkdownLoader.call(context as any, source);
}

const source = [
  '---',
  'title: Guide',
  'description: A guide page',
  '---',
  '',
  '# Intro',
  '',
  '## Getting started',
  '',
  '### Details',
  '',
  '## Getting started'
].join('\n');

describe('vue-markdown-loader', () => {
  test('attaches front matter and heading metadata', () => {
    const code = runLoader(source, { wrapper: '/fake/layout.vue' });
    expect(code).toContain('import Wrapper from "/fake/layout.vue";');
    expect(code).toContain('"title": "Guide"');
    expect(code).toContain('"description": "A guide page"');
    expect(code).toContain('"text": "Getting started"');
    expect(code).toContain('"slug": "getting-started-1"');
    expect(code).toContain('"level": 2');
    expect(code).toContain('return h(Wrapper, { ...props, frontMatter }');
  });

  test('absorbs the page frontMatter prop so it cannot override headings through fallthrough attrs', () => {
    const code = runLoader(source, { wrapper: '/fake/layout.vue' });
    expect(code).toContain('inheritAttrs: false');
    expect(code).toMatch(/props:\s*{\s*frontMatter:/);
  });

  test('omits heading metadata when headings are disabled', () => {
    const code = runLoader('# Intro', { headings: false });
    expect(code).not.toContain('"headings"');
    expect(code).not.toContain('slug');
  });
});
