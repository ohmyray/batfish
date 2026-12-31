import fs from 'fs';
import os from 'os';
import path from 'path';
import generateSitemap from '../../../packages/core/src/build/output/generate-sitemap';

describe('generateSitemap', () => {
  let outDir: string;

  beforeEach(() => {
    outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-sitemap-'));
    fs.mkdirSync(path.join(outDir, 'configuration'));
    fs.mkdirSync(path.join(outDir, 'api', 'types'), {
      recursive: true
    });
    fs.writeFileSync(path.join(outDir, 'index.html'), 'home');
    fs.writeFileSync(
      path.join(outDir, 'configuration', 'index.html'),
      'config'
    );
    fs.writeFileSync(path.join(outDir, 'api', 'types', 'index.html'), 'types');
    fs.writeFileSync(path.join(outDir, '404.html'), 'not found');
  });

  afterEach(() => {
    fs.rmSync(outDir, { recursive: true, force: true });
  });

  test('writes canonical page URLs and skips the 404 page', async () => {
    await generateSitemap({
      outDir,
      origin: 'https://example.com',
      base: '/batfish',
      sitemap: true
    } as any);
    const sitemap = fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8');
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
    fs.mkdirSync(path.join(outDir, 'a&b'));
    fs.writeFileSync(path.join(outDir, 'a&b', 'index.html'), 'amp');
    const alternatesSeen: string[] = [];
    await generateSitemap({
      outDir,
      origin: 'https://example.com',
      base: '/batfish',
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
    const sitemap = fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8');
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
