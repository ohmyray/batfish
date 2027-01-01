import rehypeDocsLinks, {
  rewriteDocsUrl
} from '../../docs-site/src/rehype-docs-links';

describe('rewriteDocsUrl', () => {
  test('rewrites docs Markdown links to site routes while keeping hashes', () => {
    expect(rewriteDocsUrl('./configuration.md#styles')).toBe(
      '/batfish/configuration/#styles'
    );
    expect(rewriteDocsUrl('../docs/batfish-modules.md#route-to')).toBe(
      '/batfish/batfish-modules/#route-to'
    );
    expect(rewriteDocsUrl('../../docs/api/types.md')).toBe(
      '/batfish/api/types/'
    );
  });

  test('maps README files to the overview page', () => {
    expect(rewriteDocsUrl('../README.md#prefixing-urls')).toBe(
      '/batfish/overview/#prefixing-urls'
    );
    expect(rewriteDocsUrl('./README.zh.md#配置')).toBe(
      '/batfish/zh/overview/#配置'
    );
    expect(rewriteDocsUrl('./README.zh-CN.md')).toBe('/batfish/zh/overview/');
  });

  test('moves relative image paths to copied site assets', () => {
    expect(rewriteDocsUrl('../batfish-ultra.png')).toBe(
      '/batfish/batfish-ultra.png'
    );
    expect(rewriteDocsUrl('./batfish-dark.png')).toBe(
      '/batfish/batfish-dark.png'
    );
  });

  test('points example directories at GitHub', () => {
    expect(rewriteDocsUrl('../examples/internal-routing')).toBe(
      'https://github.com/ohmyray/batfish/tree/main/examples/internal-routing'
    );
    expect(rewriteDocsUrl('examples/basic#setup')).toBe(
      'https://github.com/ohmyray/batfish/tree/main/examples/basic#setup'
    );
    expect(rewriteDocsUrl('packages/create-batfish')).toBe(
      'https://github.com/ohmyray/batfish/tree/main/packages/create-batfish'
    );
  });

  test('points repository-only docs at GitHub', () => {
    expect(rewriteDocsUrl('./glossary.md')).toBe(
      'https://github.com/ohmyray/batfish/blob/main/docs/glossary.md'
    );
    expect(rewriteDocsUrl('./documentation.yml')).toBe(
      'https://github.com/ohmyray/batfish/blob/main/docs/documentation.yml'
    );
    expect(rewriteDocsUrl('./adr/0001-rspack-bridge-tap-untap.md')).toBe(
      'https://github.com/ohmyray/batfish/blob/main/docs/adr/0001-rspack-bridge-tap-untap.md'
    );
  });

  test('prefixes root-relative site links with the deployment base', () => {
    expect(rewriteDocsUrl('/zh/configuration/#styles')).toBe(
      '/batfish/zh/configuration/#styles'
    );
    expect(rewriteDocsUrl('/api/types/')).toBe('/batfish/api/types/');
    expect(rewriteDocsUrl('/batfish/zh/cli/')).toBe('/batfish/zh/cli/');
  });

  test('leaves external, anchor, and interpolation URLs untouched', () => {
    expect(rewriteDocsUrl('https://example.com/docs/intro.md')).toBe(
      'https://example.com/docs/intro.md'
    );
    expect(rewriteDocsUrl('#local-section')).toBe('#local-section');
    expect(rewriteDocsUrl('mailto:docs@example.com')).toBe(
      'mailto:docs@example.com'
    );
    expect(rewriteDocsUrl("{{prefixUrl('/about')}}")).toBe(
      "{{prefixUrl('/about')}}"
    );
  });
});

describe('rehypeDocsLinks', () => {
  test('removes the generated table of contents section and rewrites links', () => {
    const tree = {
      type: 'root',
      children: [
        {
          type: 'element',
          tagName: 'h2',
          properties: {},
          children: [{ type: 'text', value: 'Table of contents' }]
        },
        {
          type: 'element',
          tagName: 'ul',
          properties: {},
          children: []
        },
        {
          type: 'element',
          tagName: 'h2',
          properties: {},
          children: [{ type: 'text', value: 'Usage' }]
        },
        {
          type: 'element',
          tagName: 'a',
          properties: { href: './configuration.md#usage' },
          children: []
        },
        {
          type: 'element',
          tagName: 'a',
          properties: { href: 'https://example.com' },
          children: []
        },
        {
          type: 'element',
          tagName: 'img',
          properties: { src: '../batfish-ultra.png' },
          children: []
        }
      ]
    };

    rehypeDocsLinks()(tree);

    expect(tree.children.map((child) => child.tagName)).toEqual([
      'h2',
      'a',
      'a',
      'img'
    ]);
    expect(tree.children[0].children[0].value).toBe('Usage');
    expect(tree.children[1].properties).toEqual({
      href: '/batfish/configuration/#usage'
    });
    expect(tree.children[2].properties).toEqual({
      href: 'https://example.com',
      target: '_blank',
      rel: 'noopener noreferrer'
    });
    expect(tree.children[3].properties).toEqual({
      src: '/batfish/batfish-ultra.png'
    });
  });

  test('makes wide Markdown tables keyboard-focusable for horizontal scrolling', () => {
    const tree = {
      type: 'root',
      children: [
        {
          type: 'element',
          tagName: 'table',
          properties: {},
          children: []
        },
        {
          type: 'element',
          tagName: 'div',
          properties: {},
          children: [
            {
              type: 'element',
              tagName: 'table',
              properties: { tabIndex: 0 },
              children: []
            }
          ]
        }
      ]
    };

    rehypeDocsLinks()(tree);

    expect(tree.children[0].properties).toEqual({ tabIndex: 0 });
    expect(tree.children[1].children[0].properties).toEqual({ tabIndex: 0 });
  });

  test('adds permalink anchors to headings with ids', () => {
    const tree = {
      type: 'root',
      children: [
        {
          type: 'element',
          tagName: 'h2',
          properties: { id: 'usage' },
          children: [{ type: 'text', value: 'Usage' }]
        },
        {
          type: 'element',
          tagName: 'h5',
          properties: { id: 'minor' },
          children: [{ type: 'text', value: 'Minor' }]
        }
      ]
    };

    rehypeDocsLinks()(tree);

    const heading = tree.children[0];
    expect(heading.children).toHaveLength(2);
    expect(heading.children[1]).toEqual({
      type: 'element',
      tagName: 'a',
      properties: {
        href: '#usage',
        className: ['heading-anchor'],
        'aria-label': 'Permalink to Usage'
      },
      children: [{ type: 'text', value: '#' }]
    });
    expect(tree.children[1].children).toHaveLength(1);
  });
});
