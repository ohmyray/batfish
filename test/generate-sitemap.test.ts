'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import generateSitemap from '../packages/core/src/build/generate-sitemap';

describe('generateSitemap', () => {
  let outputDirectory: string;

  beforeEach(() => {
    outputDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-sitemap-')
    );
    fs.mkdirSync(path.join(outputDirectory, 'configuration'));
    fs.mkdirSync(path.join(outputDirectory, 'api', 'types'), {
      recursive: true
    });
    fs.writeFileSync(path.join(outputDirectory, 'index.html'), 'home');
    fs.writeFileSync(
      path.join(outputDirectory, 'configuration', 'index.html'),
      'config'
    );
    fs.writeFileSync(
      path.join(outputDirectory, 'api', 'types', 'index.html'),
      'types'
    );
    fs.writeFileSync(path.join(outputDirectory, '404.html'), 'not found');
  });

  afterEach(() => {
    fs.rmSync(outputDirectory, { recursive: true, force: true });
  });

  test('writes canonical page URLs and skips the 404 page', async () => {
    await generateSitemap({
      outputDirectory,
      siteOrigin: 'https://example.com',
      siteBasePath: '/batfish',
      sitemap: true
    } as any);
    const sitemap = fs.readFileSync(
      path.join(outputDirectory, 'sitemap.xml'),
      'utf8'
    );
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1]
    );
    expect(urls.sort()).toEqual([
      'https://example.com/batfish/',
      'https://example.com/batfish/api/types/',
      'https://example.com/batfish/configuration/'
    ]);
    expect(sitemap).not.toContain('404');
  });

  test('emits xhtml alternates and escapes XML values', async () => {
    fs.mkdirSync(path.join(outputDirectory, 'a&b'));
    fs.writeFileSync(path.join(outputDirectory, 'a&b', 'index.html'), 'amp');
    const alternatesSeen: string[] = [];
    await generateSitemap({
      outputDirectory,
      siteOrigin: 'https://example.com',
      siteBasePath: '/batfish',
      sitemap: {
        alternates: (filepath: string) => {
          alternatesSeen.push(filepath);
          const isZh = filepath.startsWith('zh/');
          const leaf = isZh ? filepath.slice(3) : filepath;
          return [
            {
              hreflang: 'en',
              href: `https://example.com/batfish/${leaf}`
            },
            {
              hreflang: 'zh-CN',
              href: `https://example.com/batfish/zh/${leaf}`
            }
          ];
        }
      }
    } as any);
    const sitemap = fs.readFileSync(
      path.join(outputDirectory, 'sitemap.xml'),
      'utf8'
    );
    expect(sitemap).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(sitemap).toContain(
      '<loc>https://example.com/batfish/configuration/</loc>'
    );
    expect(sitemap).toContain(
      '<xhtml:link rel="alternate" hreflang="en" href="https://example.com/batfish/configuration/"/>'
    );
    expect(sitemap).toContain(
      '<xhtml:link rel="alternate" hreflang="zh-CN" href="https://example.com/batfish/zh/configuration/"/>'
    );
    expect(sitemap).toContain(
      '<loc>https://example.com/batfish/a&amp;b/</loc>'
    );
    expect(alternatesSeen).toEqual(
      expect.arrayContaining(['', 'configuration/', 'api/types/', 'a&b/'])
    );
    expect(sitemap).not.toContain('404');
  });
});
