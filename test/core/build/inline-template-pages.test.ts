import fs from 'fs';
import os from 'os';
import path from 'path';
import { inlineTemplatePages } from '../../../packages/core/src/build/html/inline-template-pages';
import {
  PAGE_CACHE_CSS_URL_PLACEHOLDER,
  PAGE_CACHE_MANIFEST_PLACEHOLDER
} from '../../../packages/core/src/build/cache/html-cache';
import constants from '../../../packages/core/src/shared/constants';

describe('inlineTemplatePages', () => {
  let root: string;
  let temporaryDirectory: string;
  let outputDirectory: string;
  let templateCacheDirectory: string;
  let cacheDirectory: string;
  let cssPath: string;
  let batfishConfig: any;
  let routes: any[];
  let templateRouteKeys: Record<string, string>;
  let routeKeys: Record<string, string>;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-inline-template-'));
    temporaryDirectory = path.join(root, 'tmp');
    outputDirectory = path.join(root, 'dist');
    templateCacheDirectory = path.join(temporaryDirectory, 'templates');
    cacheDirectory = path.join(temporaryDirectory, 'pages');
    fs.mkdirSync(templateCacheDirectory, { recursive: true });
    cssPath = path.join(root, 'style.css');
    fs.writeFileSync(cssPath, '.used { color: red; } .unused { color: blue; }');
    batfishConfig = {
      siteBasePath: '/docs',
      outputDirectory,
      temporaryDirectory,
      production: true
    };
    routes = [
      { path: '/docs', chunkName: 'index', is404: false },
      { path: '/docs/about', chunkName: 'about', is404: false },
      { path: '/docs/404', chunkName: '404', is404: true }
    ];
    templateRouteKeys = {
      '/docs': 'template-index',
      '/docs/about': 'template-about',
      '/docs/404': 'template-404'
    };
    routeKeys = {
      '/docs': 'page-index',
      '/docs/about': 'page-about',
      '/docs/404': 'page-404'
    };
    routes.forEach((route) => {
      const templateKey = templateRouteKeys[route.path];
      fs.writeFileSync(
        path.join(templateCacheDirectory, `${templateKey}.html`),
        `<!doctype html><html><head><link rel="stylesheet" href="${PAGE_CACHE_CSS_URL_PLACEHOLDER}">${
          constants.INLINE_CSS_MARKER
        }</head><body><div class="${
          route.is404 ? 'missing' : 'used'
        }"></div><script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script></body></html>`
      );
    });
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function run(overrides: Record<string, unknown> = {}) {
    return inlineTemplatePages({
      batfishConfig,
      templateCacheDirectory,
      templateRouteKeys,
      cacheDirectory,
      routeKeys,
      routes,
      cssPath,
      cssUrl: '/docs/style.css',
      cssUrlPlaceholder: false,
      manifestJs: 'window.__MANIFEST__=1;',
      minified: true,
      ...overrides
    });
  }

  test('writes final HTML and page cache entries in one pass', async () => {
    const result = await run();
    expect(result).toMatchObject({
      totalPages: 3,
      inlineCssApplied: true
    });
    expect(result.renderedFiles).toHaveLength(3);
    expect(result.renderedPages.map((entry) => entry.routePath)).toEqual([
      '/docs',
      '/docs/404',
      '/docs/about'
    ]);

    const indexHtml = fs.readFileSync(
      path.join(outputDirectory, 'index.html'),
      'utf8'
    );
    expect(indexHtml).toContain('class="used"');
    expect(indexHtml).toContain('href="/docs/style.css"');
    expect(indexHtml).toContain('window.__MANIFEST__=1;');
    expect(indexHtml).toContain('<style>');
    expect(indexHtml).toContain('color: red');
    expect(indexHtml).not.toContain('color: blue');
    expect(indexHtml).not.toContain(constants.INLINE_CSS_MARKER);
    expect(indexHtml).not.toContain(PAGE_CACHE_MANIFEST_PLACEHOLDER);
    expect(indexHtml).not.toContain(PAGE_CACHE_CSS_URL_PLACEHOLDER);
    expect(
      fs.readFileSync(path.join(outputDirectory, '404.html'), 'utf8')
    ).toContain('class="missing"');

    const cachedIndex = fs.readFileSync(
      path.join(cacheDirectory, 'page-index.html'),
      'utf8'
    );
    expect(cachedIndex).toContain(PAGE_CACHE_MANIFEST_PLACEHOLDER);
    expect(cachedIndex).not.toContain('window.__MANIFEST__=1;');
    expect(cachedIndex).toContain('href="/docs/style.css"');
    expect(cachedIndex).toContain('color: red');
    expect(cachedIndex).not.toContain(constants.INLINE_CSS_MARKER);
    expect(fs.existsSync(path.join(cacheDirectory, 'page-about.html'))).toBe(
      true
    );
    expect(fs.existsSync(path.join(cacheDirectory, 'page-404.html'))).toBe(
      true
    );
  });

  test('falls back to restoring templates without CSS when no stylesheet exists', async () => {
    const result = await run({ cssPath: undefined });
    expect(result.inlineCssApplied).toBe(false);
    expect(result.renderedFiles).toHaveLength(3);
    const indexHtml = fs.readFileSync(
      path.join(outputDirectory, 'index.html'),
      'utf8'
    );
    expect(indexHtml).toContain('href="/docs/style.css"');
    expect(indexHtml).toContain(constants.INLINE_CSS_MARKER);
    expect(fs.existsSync(path.join(cacheDirectory, 'page-index.html'))).toBe(
      false
    );
  });
});
