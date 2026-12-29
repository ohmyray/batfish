'use strict';

import parseFrontMatter from '../packages/core/src/shared/parse-front-matter';

describe('parseFrontMatter', () => {
  test('returns an empty object without front matter', () => {
    expect(parseFrontMatter('# Heading\n\nBody', ['---', '---'])).toEqual({});
    expect(parseFrontMatter('---\n---\nBody', ['---', '---'])).toEqual({});
  });

  test('parses common flat YAML scalars', () => {
    const content = [
      '---',
      'title: "Advanced usage"',
      "description: 'It''s a page'",
      'plain: Hello world',
      'published: false',
      'draft: True',
      'order: 3',
      'ratio: 1.5',
      'missing: null',
      'tilde: ~',
      '---',
      '# Body'
    ].join('\n');
    expect(parseFrontMatter(content, ['---', '---'])).toEqual({
      title: 'Advanced usage',
      description: "It's a page",
      plain: 'Hello world',
      published: false,
      draft: true,
      order: 3,
      ratio: 1.5,
      missing: null,
      tilde: null
    });
  });

  test('handles BOM, CRLF, and an explicit yaml language marker', () => {
    const content = '\uFEFF---yaml\r\ntitle: "Docs"\r\norder: 2\r\n---\r\nBody';
    expect(parseFrontMatter(content, ['---', '---'])).toEqual({
      title: 'Docs',
      order: 2
    });
  });

  test('parses JS-style front matter delimiters', () => {
    const content =
      '/*---\ntitle: "Widget"\n---*/\nexport default function Page() {}';
    expect(parseFrontMatter(content, ['/*---', '---*/'])).toEqual({
      title: 'Widget'
    });
  });

  test('falls back to full YAML for nested structures', () => {
    const content = [
      '---',
      'title: "Complex"',
      'tags:',
      '  - docs',
      '  - build',
      'meta:',
      '  author: Batfish',
      '---'
    ].join('\n');
    expect(parseFrontMatter(content, ['---', '---'])).toEqual({
      title: 'Complex',
      tags: ['docs', 'build'],
      meta: { author: 'Batfish' }
    });
  });

  test('falls back to full YAML for comments, flow collections, and block scalars', () => {
    const content = [
      '---',
      'title: Hello # comment',
      'tags: [a, b]',
      'summary: |',
      '  first line',
      '  second line',
      'date: 2024-01-02',
      '---'
    ].join('\n');
    expect(parseFrontMatter(content, ['---', '---'])).toEqual({
      title: 'Hello',
      tags: ['a', 'b'],
      summary: 'first line\nsecond line\n',
      date: new Date('2024-01-02T00:00:00.000Z')
    });
  });

  test('propagates YAML syntax errors through the fallback parser', () => {
    expect(() =>
      parseFrontMatter('---\ntitle: "unterminated\n---', ['---', '---'])
    ).toThrow();
  });
});
