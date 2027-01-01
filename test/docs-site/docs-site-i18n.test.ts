import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_LOCALE,
  LOCALES,
  SITE_STRINGS,
  absoluteLocalizedUrl,
  getAlternateLocale,
  getLocaleFromPath,
  getLocaleMeta,
  getSiteStrings,
  isLocale,
  languageSwitchHref,
  localizeLocationPath,
  localizePath,
  stripLocalePrefix
} from '../../docs-site/src/i18n';
import {
  flattenNavigation,
  getAdjacentNavItems,
  getCurrentNavItem,
  getNavigation
} from '../../docs-site/src/navigation';
import rehypeDocsLinks, {
  rewriteDocsUrl
} from '../../docs-site/src/rehype-docs-links';
import {
  buildSearchIndex,
  urlForDocsTarget,
  writeSearchIndex
} from '../../scripts/docs-site-search';

describe('docs-site i18n locale helpers', () => {
  test('detects Chinese from the /zh route prefix only', () => {
    expect(DEFAULT_LOCALE).toBe('en');
    expect(isLocale('zh')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(getLocaleFromPath(undefined)).toBe('en');
    expect(getLocaleFromPath('/')).toBe('en');
    expect(getLocaleFromPath('/configuration/')).toBe('en');
    expect(getLocaleFromPath('/zh')).toBe('zh');
    expect(getLocaleFromPath('/zh/')).toBe('zh');
    expect(getLocaleFromPath('/zh/configuration/')).toBe('zh');
    expect(getLocaleFromPath('/zh/configuration/?q=1#x')).toBe('zh');
    expect(getLocaleFromPath('/zhong/configuration/')).toBe('en');
    expect(getLocaleFromPath('/batfish/zh/configuration/')).toBe('zh');
    expect(getLocaleFromPath('/batfish/zh/')).toBe('zh');
    expect(getLocaleFromPath('/batfish/configuration/')).toBe('en');
  });

  test('strips, adds, and swaps locale prefixes without duplicating them', () => {
    expect(stripLocalePrefix('/zh')).toBe('/');
    expect(stripLocalePrefix('/zh/')).toBe('/');
    expect(stripLocalePrefix('/zh/configuration/')).toBe('/configuration/');
    expect(stripLocalePrefix('/batfish/zh/configuration/')).toBe(
      '/configuration/'
    );
    expect(stripLocalePrefix('/batfish/configuration/')).toBe(
      '/configuration/'
    );
    expect(stripLocalePrefix('/configuration/')).toBe('/configuration/');
    expect(stripLocalePrefix('/configuration/?q=1#x')).toBe('/configuration/');

    expect(localizePath('/', 'zh')).toBe('/batfish/zh/');
    expect(localizePath('/configuration/', 'zh')).toBe(
      '/batfish/zh/configuration/'
    );
    expect(localizePath('/batfish/zh/configuration/', 'zh')).toBe(
      '/batfish/zh/configuration/'
    );
    expect(localizePath('/batfish/zh/configuration/', 'en')).toBe(
      '/batfish/configuration/'
    );
    expect(localizePath('/zh', 'en')).toBe('/batfish/');
    expect(localizePath('/configuration/', 'en')).toBe(
      '/batfish/configuration/'
    );
  });

  test('builds absolute canonical and alternate URLs for each locale', () => {
    expect(
      absoluteLocalizedUrl(
        'https://ohmyray.github.io/',
        '/configuration/',
        'en'
      )
    ).toBe('https://ohmyray.github.io/batfish/configuration/');
    expect(
      absoluteLocalizedUrl(
        'https://ohmyray.github.io',
        '/zh/configuration/',
        'zh'
      )
    ).toBe('https://ohmyray.github.io/batfish/zh/configuration/');
    expect(
      absoluteLocalizedUrl('https://ohmyray.github.io', '/zh/', 'en')
    ).toBe('https://ohmyray.github.io/batfish/');
    expect(
      absoluteLocalizedUrl(
        'https://ohmyray.github.io',
        '/configuration/?q=1#x',
        'zh'
      )
    ).toBe('https://ohmyray.github.io/batfish/zh/configuration/');
    expect(
      absoluteLocalizedUrl(
        'https://ohmyray.github.io',
        '/batfish/zh/configuration/',
        'en'
      )
    ).toBe('https://ohmyray.github.io/batfish/configuration/');
  });

  test('preserves query strings and hashes when switching languages', () => {
    expect(
      localizeLocationPath(
        {
          pathname: '/batfish/zh/configuration/',
          search: '?q=1',
          hash: '#sitemap'
        },
        'en'
      )
    ).toBe('/batfish/configuration/?q=1#sitemap');
    expect(
      languageSwitchHref(
        {
          pathname: '/batfish/configuration/',
          search: '?q=1',
          hash: '#sitemap'
        },
        'zh'
      )
    ).toBe('/batfish/zh/configuration/?q=1#sitemap');
    expect(
      languageSwitchHref(
        { pathname: '/batfish/zh/api/types/', hash: '#枚举' },
        'en'
      )
    ).toBe('/batfish/api/types/#枚举');
    expect(languageSwitchHref(undefined, 'zh')).toBe('/batfish/zh/');
    expect(languageSwitchHref({ pathname: '/404/' }, 'zh')).toBe(
      '/batfish/zh/'
    );
    expect(languageSwitchHref({ pathname: '/batfish/zh/404/' }, 'en')).toBe(
      '/batfish/'
    );
    expect(
      languageSwitchHref(
        { pathname: '/zh/configuration/', search: '?q=1', hash: '#sitemap' },
        'en'
      )
    ).toBe('/batfish/configuration/?q=1#sitemap');
  });

  test('exposes localized site strings and metadata', () => {
    expect(Object.keys(LOCALES)).toEqual(['en', 'zh']);
    expect(getLocaleMeta('en')).toMatchObject({
      htmlLang: 'en',
      shortLabel: 'EN',
      ogLocale: 'en_US'
    });
    expect(getLocaleMeta('zh')).toMatchObject({
      htmlLang: 'zh-CN',
      shortLabel: '中文',
      ogLocale: 'zh_CN'
    });
    expect(getAlternateLocale('en')).toBe('zh');
    expect(getAlternateLocale('zh')).toBe('en');
    expect(getSiteStrings('en').language).toEqual({
      switchLabel: '中文',
      switchAria: 'Switch to Chinese'
    });
    expect(getSiteStrings('zh').language).toEqual({
      switchLabel: 'EN',
      switchAria: 'Switch to English'
    });
    expect(SITE_STRINGS.zh.search.trigger).toBe('搜索');
    expect(SITE_STRINGS.zh.docs.onThisPage).toBe('本页目录');
    expect(SITE_STRINGS.en.docs.breadcrumbAria).toBe('Breadcrumb');
    expect(SITE_STRINGS.zh.docs.breadcrumbAria).toBe('面包屑导航');
    expect(SITE_STRINGS.zh.notFound.heading).toBe('这个页面游走了。');
  });
});

describe('localized navigation', () => {
  test('keeps English routes and source paths unchanged', () => {
    const flat = flattenNavigation('en');
    expect(flat).toHaveLength(13);
    const configuration = flat.find(
      (item) => item.href === '/batfish/configuration/'
    );
    expect(configuration).toMatchObject({
      title: 'Configuration',
      groupTitle: 'Getting started',
      sourcePath: 'docs/configuration.md'
    });
  });

  test('prefixes Chinese navigation links and points to Chinese sources', () => {
    const navigation = getNavigation('zh');
    expect(navigation[0].title).toBe('快速开始');
    const flat = flattenNavigation('zh');
    expect(flat).toHaveLength(13);
    expect(flat.every((item) => item.href.startsWith('/batfish/zh/'))).toBe(
      true
    );
    expect(flat.every((item) => item.sourcePath.startsWith('docs/zh/'))).toBe(
      true
    );
    expect(flat[0]).toMatchObject({
      title: '概览',
      href: '/batfish/zh/overview/',
      sourcePath: 'docs/zh/overview.md'
    });
  });

  test('resolves current and adjacent Chinese docs', () => {
    expect(getCurrentNavItem('/batfish/zh/configuration/')).toMatchObject({
      title: '配置',
      href: '/batfish/zh/configuration/',
      sourcePath: 'docs/zh/configuration.md'
    });
    expect(getCurrentNavItem('/zh/configuration/')).toMatchObject({
      title: '配置',
      href: '/batfish/zh/configuration/'
    });
    expect(getCurrentNavItem('/zh/configuration')).toMatchObject({
      title: '配置'
    });
    expect(getCurrentNavItem('/configuration/')).toMatchObject({
      title: 'Configuration'
    });
    expect(getCurrentNavItem('/zh/missing/')).toBeUndefined();

    const adjacent = getAdjacentNavItems('/zh/configuration/');
    expect(adjacent.previous).toMatchObject({
      title: '概览',
      href: '/batfish/zh/overview/'
    });
    expect(adjacent.next).toMatchObject({
      title: 'CLI 参考',
      href: '/batfish/zh/cli/'
    });
    expect(getAdjacentNavItems('/zh/overview/').previous).toBeUndefined();
    expect(getAdjacentNavItems('/zh/packages/cli/').next).toBeUndefined();
  });
});

describe('localized docs link rewriting', () => {
  test('localizes Markdown links for Chinese pages', () => {
    expect(rewriteDocsUrl('./configuration.md#styles', 'zh')).toBe(
      '/batfish/zh/configuration/#styles'
    );
    expect(rewriteDocsUrl('../README.md#prefixing-urls', 'zh')).toBe(
      '/batfish/zh/overview/#prefixing-urls'
    );
    expect(rewriteDocsUrl('../../docs/api/types.md', 'zh')).toBe(
      '/batfish/zh/api/types/'
    );
    expect(rewriteDocsUrl('./configuration.md#styles', 'en')).toBe(
      '/batfish/configuration/#styles'
    );
  });

  test('keeps assets, external links, and already-prefixed links intact', () => {
    expect(rewriteDocsUrl('../../batfish-ultra.png', 'zh')).toBe(
      '/batfish/batfish-ultra.png'
    );
    expect(rewriteDocsUrl('https://example.com/docs/intro.md', 'zh')).toBe(
      'https://example.com/docs/intro.md'
    );
    expect(rewriteDocsUrl('/zh/configuration/', 'zh')).toBe(
      '/batfish/zh/configuration/'
    );
    expect(rewriteDocsUrl('/zh/configuration/#styles', 'zh')).toBe(
      '/batfish/zh/configuration/#styles'
    );
    expect(rewriteDocsUrl('/api/types/', 'zh')).toBe('/batfish/api/types/');
    expect(rewriteDocsUrl('#local-section', 'zh')).toBe('#local-section');
  });

  test('infers the Chinese locale from the page file path and skips 目录', () => {
    const tree = {
      type: 'root',
      children: [
        {
          type: 'element',
          tagName: 'h2',
          properties: {},
          children: [{ type: 'text', value: '目录' }]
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
          properties: { id: '配置' },
          children: [{ type: 'text', value: '配置' }]
        },
        {
          type: 'element',
          tagName: 'a',
          properties: { href: './configuration.md#配置' },
          children: []
        }
      ]
    };

    rehypeDocsLinks()(tree, {
      path: '/repo/docs-site/src/pages/zh/overview.md'
    });

    expect(tree.children.map((child) => child.tagName)).toEqual(['h2', 'a']);
    const heading = tree.children[0];
    expect(heading.children).toHaveLength(2);
    expect(heading.children[1]).toEqual({
      type: 'element',
      tagName: 'a',
      properties: {
        href: '#配置',
        className: ['heading-anchor'],
        'aria-label': '指向此标题的链接：配置'
      },
      children: [{ type: 'text', value: '#' }]
    });
    expect(tree.children[1].properties).toEqual({
      href: '/batfish/zh/configuration/#配置'
    });
  });
});

describe('localized search index', () => {
  test('maps localized page targets to localized URLs', () => {
    expect(urlForDocsTarget('zh/overview.md')).toBe('/zh/overview/');
    expect(urlForDocsTarget('zh/api/types.md')).toBe('/zh/api/types/');
    expect(urlForDocsTarget('zh/index.md')).toBe('/zh/');
    expect(urlForDocsTarget('zh/packages/core.md')).toBe('/zh/packages/core/');
  });

  test('builds and writes a Chinese index to a nested output path', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-zh-'));
    try {
      const pagePath = path.join(directory, 'zh', 'guide.md');
      fs.mkdirSync(path.dirname(pagePath), { recursive: true });
      fs.writeFileSync(
        pagePath,
        [
          '# 指南',
          '',
          '## 目录',
          '',
          '- [配置](/zh/configuration/)',
          '- [进阶用法](/zh/advanced-usage/)',
          '',
          '## 快速开始',
          '',
          '使用 **Batfish** 构建静态站点。',
          '',
          '## 进阶用法',
          '',
          '通过 `router.progress` 显示进度条。'
        ].join('\n')
      );

      const entries = [
        {
          source: 'docs/zh/guide.md',
          target: 'zh/guide.md',
          title: '指南',
          description: '中文指南'
        }
      ];
      const index = buildSearchIndex(directory, entries);
      expect(index.documents[0].url).toBe('/zh/guide/');
      expect(
        index.documents[0].sections.map((section) => section.heading)
      ).toEqual(['快速开始', '进阶用法']);
      expect(
        index.documents[0].sections.map((section) => section.anchor)
      ).toEqual(['快速开始', '进阶用法']);
      expect(index.documents[0].sections[0].content).toContain(
        '使用 Batfish 构建静态站点'
      );
      expect(
        index.documents[0].sections.some((section) =>
          section.content.includes('配置')
        )
      ).toBe(false);

      const outputPath = writeSearchIndex(
        directory,
        entries,
        'zh/search-index.json'
      );
      expect(outputPath).toBe(path.join(directory, 'zh', 'search-index.json'));
      const written = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
      expect(written.version).toBe(1);
      expect(written.documents[0].url).toBe('/zh/guide/');
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
