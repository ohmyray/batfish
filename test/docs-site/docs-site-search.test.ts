import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildSearchIndex,
  urlForDocsTarget
} from '../../scripts/docs-site-search';
import {
  highlightText,
  searchDocuments,
  tokenizeSearchQuery,
  type SearchDocument
} from '../../docs-site/src/search';

function createTempPages(files: Record<string, string>): {
  directory: string;
  cleanup: () => void;
} {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-search-'));
  for (const [relativePath, content] of Object.entries(files)) {
    const filePath = path.join(directory, relativePath);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
  }
  return {
    directory,
    cleanup: () => fs.rmSync(directory, { recursive: true, force: true })
  };
}

describe('docs search index generation', () => {
  test('derives route URLs from page targets', () => {
    expect(urlForDocsTarget('configuration.md')).toBe('/configuration/');
    expect(urlForDocsTarget('api/types.md')).toBe('/api/types/');
    expect(urlForDocsTarget('index.md')).toBe('/');
  });

  test('extracts sections, skips the table of contents, and preserves code fences', () => {
    const { directory, cleanup } = createTempPages({
      'guide.md': [
        '---',
        'title: Guide',
        'description: Guide description',
        '---',
        '# Guide',
        '',
        '## Table of contents',
        '',
        '- [Overview](#overview)',
        '- [Details](#details)',
        '',
        '## Overview',
        '',
        'A **friendly** guide with [links](/target/) and `inlineCode`.',
        '',
        '### Details',
        '',
        '```ts',
        '## not a heading',
        'const value = 1;',
        '```',
        '',
        '## Repeated',
        '',
        'First repeated section.',
        '',
        '## Repeated',
        '',
        'Second repeated section.'
      ].join('\n')
    });
    try {
      const index = buildSearchIndex(directory, [
        {
          source: 'guide.md',
          target: 'guide.md',
          title: 'Guide',
          description: 'Guide description'
        }
      ]);
      expect(index.documents).toHaveLength(1);
      const document = index.documents[0];
      expect(document.url).toBe('/guide/');
      expect(document.sections.map((section) => section.anchor)).toEqual([
        'overview',
        'details',
        'repeated',
        'repeated-1'
      ]);
      expect(document.sections[0].content).toContain(
        'friendly guide with links'
      );
      expect(document.sections[0].content).toContain('inlineCode');
      expect(document.sections[1].content).toContain('## not a heading');
      expect(document.sections[1].content).toContain('const value = 1;');
      expect(
        document.sections.some((section) =>
          section.content.includes('Table of contents')
        )
      ).toBe(false);
    } finally {
      cleanup();
    }
  });

  test('uses a sensible intro section for documents without headings', () => {
    const { directory, cleanup } = createTempPages({
      'plain.md': 'Just some plain text content.'
    });
    try {
      const index = buildSearchIndex(directory, [
        {
          source: 'plain.md',
          target: 'plain.md',
          title: 'Plain',
          description: ''
        }
      ]);
      expect(index.documents[0].sections).toEqual([
        {
          heading: '',
          anchor: '',
          content: 'Just some plain text content.'
        }
      ]);
    } finally {
      cleanup();
    }
  });
});

describe('docs search client utilities', () => {
  const documents: SearchDocument[] = [
    {
      title: 'Configuration',
      description: 'All Batfish options.',
      url: '/configuration/',
      sections: [
        {
          heading: '',
          anchor: '',
          content: 'Configure the site generator.'
        },
        {
          heading: 'router.prefetch',
          anchor: 'routerprefetch',
          content:
            'Prefetch internal page chunks when hovering an internal link before navigation.'
        },
        {
          heading: 'sitemap',
          anchor: 'sitemap',
          content: 'Generate a sitemap.xml from the configured site origin.'
        }
      ]
    },
    {
      title: 'Q & A',
      description: 'Frequently asked questions.',
      url: '/q-and-a/',
      sections: [
        {
          heading:
            "What if I want to use React Router instead of Batfish's router?",
          anchor: 'react-router',
          content: 'You can provide a custom application wrapper.'
        },
        {
          heading: 'CSS in JS',
          anchor: 'css-in-js',
          content: 'Batfish uses plain CSS and PostCSS.'
        }
      ]
    }
  ];

  test('tokenizes queries and deduplicates tokens', () => {
    expect(tokenizeSearchQuery('  Prefetch-Links  links  ')).toEqual([
      'prefetch-links',
      'links'
    ]);
    expect(tokenizeSearchQuery('…')).toEqual([]);
  });

  test('ranks heading matches first and returns section anchors', () => {
    const results = searchDocuments(documents, 'router.prefetch');
    expect(results[0].document.title).toBe('Configuration');
    expect(results[0].section.heading).toBe('router.prefetch');
    expect(results[0].url).toBe('/configuration/#routerprefetch');
  });

  test('requires every query token and supports multi-term queries', () => {
    expect(searchDocuments(documents, 'react router')).toHaveLength(1);
    expect(searchDocuments(documents, 'react router')[0].url).toBe(
      '/q-and-a/#react-router'
    );
    expect(searchDocuments(documents, 'prefetch sitemap')).toHaveLength(0);
    expect(searchDocuments(documents, 'configuration')).toHaveLength(1);
  });

  test('highlights matched tokens case-insensitively', () => {
    expect(highlightText('Prefetch Links and links', ['links'])).toEqual([
      { text: 'Prefetch ', match: false },
      { text: 'Links', match: true },
      { text: ' and ', match: false },
      { text: 'links', match: true }
    ]);
    expect(highlightText('plain', [])).toEqual([
      { text: 'plain', match: false }
    ]);
  });

  test('creates snippets centered around the first matching term', () => {
    const content = `${'a '.repeat(100)}keyword ${'b '.repeat(100)}`;
    const snippet = searchDocuments(
      [
        {
          title: 'Long',
          description: '',
          url: '/long/',
          sections: [
            {
              heading: 'Long section',
              anchor: 'long-section',
              content
            }
          ]
        }
      ],
      'keyword'
    )[0].snippet;
    expect(snippet).toContain('keyword');
    expect(snippet.startsWith('…')).toBe(true);
    expect(snippet.endsWith('…')).toBe(true);
    expect(snippet.length).toBeLessThan(180);
  });
});
