import fs from 'fs';
import os from 'os';
import path from 'path';
import constants from '../../../packages/core/src/shared/constants';
import { setConfigEnvFingerprint } from '../../../packages/core/src/config/env-fingerprint';
import {
  computeHtmlCacheKey,
  computePageCacheKeys,
  convertFinalHtmlToTemplate,
  finalizeRenderedHtml,
  getCachedPageOutputFilePath,
  getPageCacheDirectory,
  getPageTemplateCacheDirectory,
  isPageCacheComplete,
  PAGE_CACHE_CSS_URL_PLACEHOLDER,
  PAGE_CACHE_MANIFEST_PLACEHOLDER,
  prunePageCache,
  restoreCachedPages,
  restoreHtmlCache,
  restoreTemplatePages,
  saveHtmlCache,
  shouldUsePageCacheCssUrlPlaceholder
} from '../../../packages/core/src/build/cache/html-cache';

describe('incremental HTML cache', () => {
  let root: string;
  let outDir: string;
  let cacheDir: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-html-cache-'));
    outDir = path.join(root, 'output');
    cacheDir = path.join(root, 'tmp');
    fs.mkdirSync(path.join(outDir, 'guide'), { recursive: true });
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), 'index');
    fs.writeFileSync(path.join(outDir, 'guide', 'index.html'), 'guide');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function createConfig(extra: Record<string, any> = {}): any {
    return {
      outDir,
      cacheDir,
      base: '/base/',
      assetsDir: 'assets',
      production: true,
      spa: false,
      inlineCss: false,
      styles: ['styles.css'],
      inlineJs: [],
      ...extra
    };
  }

  test('changes the key when build inputs change', () => {
    const config = createConfig();
    const cssPath = path.join(root, 'styles.css');
    fs.writeFileSync(cssPath, '.a { color: red; }');
    const first = computeHtmlCacheKey(config, {
      clientHash: 'client-1',
      staticHash: 'static-1',
      assets: { app: { js: 'app.js' } },
      cssFilename: cssPath
    });
    expect(
      computeHtmlCacheKey(config, {
        clientHash: 'client-2',
        staticHash: 'static-1',
        assets: { app: { js: 'app.js' } },
        cssFilename: cssPath
      })
    ).not.toBe(first);
    expect(
      computeHtmlCacheKey(config, {
        clientHash: 'client-1',
        staticHash: 'static-1',
        assets: { app: { js: 'other.js' } },
        cssFilename: cssPath
      })
    ).not.toBe(first);

    fs.writeFileSync(cssPath, '.a { color: blue; }');
    expect(
      computeHtmlCacheKey(config, {
        clientHash: 'client-1',
        staticHash: 'static-1',
        assets: { app: { js: 'app.js' } },
        cssFilename: cssPath
      })
    ).not.toBe(first);
  });

  test('is stable when asset manifest keys are emitted in a different order', () => {
    const config = createConfig();
    const first = computeHtmlCacheKey(config, {
      clientHash: 'client',
      staticHash: 'static',
      assets: {
        app: { js: 'app.js', css: 'app.css' },
        vendor: { js: 'vendor.js' },
        '': { js: ['shared.js', 'lazy.js'] }
      }
    });
    const reordered = computeHtmlCacheKey(config, {
      clientHash: 'client',
      staticHash: 'static',
      assets: {
        '': { js: ['shared.js', 'lazy.js'] },
        vendor: { js: 'vendor.js' },
        app: { css: 'app.css', js: 'app.js' }
      }
    });
    expect(reordered).toBe(first);
  });

  test('restores cached HTML after the output directory is cleaned', async () => {
    const config = createConfig();
    const key = computeHtmlCacheKey(config, { clientHash: 'c1' });
    await saveHtmlCache(config, key);

    fs.rmSync(outDir, { recursive: true, force: true });
    fs.mkdirSync(outDir, { recursive: true });

    expect(await restoreHtmlCache(config, key)).toBe(true);
    expect(fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')).toBe(
      'index'
    );
    expect(
      fs.readFileSync(path.join(outDir, 'guide', 'index.html'), 'utf8')
    ).toBe('guide');
    expect(await restoreHtmlCache(config, 'unknown-key')).toBe(false);
  });

  test('computes per-route page cache keys independent of other pages and the runtime manifest', () => {
    const config = createConfig();
    const routes = [
      { path: '/base/', chunkName: 'home', is404: false },
      { path: '/base/guide/', chunkName: 'guide', is404: false }
    ];
    const assets = {
      manifest: { js: 'manifest-1.js' },
      app: { js: 'app-1.js' },
      vendor: { js: 'vendor-1.js' },
      home: { js: 'home-1.js' },
      guide: { js: 'guide-1.js' }
    };
    const first = computePageCacheKeys(config, {
      assets,
      clientChunkHashes: { home: 'home-a', guide: 'guide-a' },
      routes
    });
    const changedGuide = computePageCacheKeys(config, {
      assets: {
        ...assets,
        manifest: { js: 'manifest-2.js' },
        guide: { js: 'guide-2.js' }
      },
      clientChunkHashes: { home: 'home-a', guide: 'guide-b' },
      routes
    });
    expect(changedGuide['/base/']).toBe(first['/base/']);
    expect(changedGuide['/base/guide/']).not.toBe(first['/base/guide/']);
  });

  test('invalidates all page cache keys when a shared asset changes', () => {
    const config = createConfig();
    const routes = [
      { path: '/base/', chunkName: 'home', is404: false },
      { path: '/base/guide/', chunkName: 'guide', is404: false }
    ];
    const assets = {
      manifest: { js: 'manifest.js' },
      app: { js: 'app-1.js' },
      vendor: { js: 'vendor.js' },
      home: { js: 'home.js' },
      guide: { js: 'guide.js' }
    };
    const first = computePageCacheKeys(config, {
      assets,
      clientChunkHashes: { home: 'home-a', guide: 'guide-a' },
      routes
    });
    const changedApp = computePageCacheKeys(config, {
      assets: { ...assets, app: { js: 'app-2.js' } },
      clientChunkHashes: { home: 'home-a', guide: 'guide-a' },
      routes
    });
    expect(changedApp['/base/']).not.toBe(first['/base/']);
    expect(changedApp['/base/guide/']).not.toBe(first['/base/guide/']);
  });

  test('invalidates page cache keys when the config env fingerprint changes', () => {
    const config = createConfig();
    setConfigEnvFingerprint(config, 'env-fingerprint-1');
    const routes = [
      { path: '/base/', chunkName: 'home', is404: false },
      { path: '/base/guide/', chunkName: 'guide', is404: false }
    ];
    const assets = {
      manifest: { js: 'manifest.js' },
      app: { js: 'app.js' },
      vendor: { js: 'vendor.js' },
      home: { js: 'home.js' },
      guide: { js: 'guide.js' }
    };
    const input = {
      assets,
      clientChunkHashes: { home: 'home-a', guide: 'guide-a' },
      routes
    };
    const first = computePageCacheKeys(config, input);

    setConfigEnvFingerprint(config, 'env-fingerprint-2');
    const updated = computePageCacheKeys(config, input);
    expect(updated['/base/']).not.toBe(first['/base/']);
    expect(updated['/base/guide/']).not.toBe(first['/base/guide/']);
  });

  test('skips page cache keys without chunk hashes and for routes without one', () => {
    const config = createConfig();
    const routes = [
      { path: '/base/', chunkName: 'home', is404: false },
      { path: '/base/other/', chunkName: 'other', is404: false }
    ];
    expect(
      computePageCacheKeys(config, {
        routes,
        clientChunkHashes: {}
      })
    ).toEqual({});
    const keys = computePageCacheKeys(config, {
      routes,
      clientChunkHashes: { home: 'home-a' }
    });
    expect(Object.keys(keys)).toEqual(['/base/']);
  });

  test('stores page cache entries with a manifest placeholder and injects the manifest into final HTML', async () => {
    const config = createConfig();
    const cacheDirectory = getPageCacheDirectory(config);
    expect(cacheDirectory).toContain(path.join('html-cache', 'v3', 'pages'));
    const htmlPath = path.join(outDir, 'index.html');
    fs.writeFileSync(
      htmlPath,
      `<script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script><div>page</div>`
    );
    fs.mkdirSync(cacheDirectory, { recursive: true });
    fs.writeFileSync(path.join(cacheDirectory, 'stale.html'), 'stale');
    await finalizeRenderedHtml({
      cacheDirectory,
      entries: [
        { routePath: '/base/', cacheKey: 'page-key', filePath: htmlPath }
      ],
      renderedFiles: [htmlPath],
      manifestJs: 'window.__manifest__ = "current";'
    });
    expect(fs.readFileSync(htmlPath, 'utf8')).toBe(
      '<script>window.__manifest__ = "current";</script><div>page</div>'
    );
    expect(
      fs.readFileSync(path.join(cacheDirectory, 'page-key.html'), 'utf8')
    ).toContain(PAGE_CACHE_MANIFEST_PLACEHOLDER);

    await prunePageCache(cacheDirectory, { '/base/': 'page-key' });
    expect(fs.existsSync(path.join(cacheDirectory, 'page-key.html'))).toBe(
      true
    );
    expect(fs.existsSync(path.join(cacheDirectory, 'stale.html'))).toBe(false);
  });

  test('keeps CSS-only edits out of page cache keys when the URL is placeholderized', () => {
    const config = createConfig();
    const routes = [
      { path: '/base/', chunkName: 'home', is404: false },
      { path: '/base/guide/', chunkName: 'guide', is404: false }
    ];
    const assets = {
      manifest: { js: 'manifest.js' },
      app: { js: 'app.js' },
      vendor: { js: 'vendor.js' },
      home: { js: 'home.js' },
      guide: { js: 'guide.js' }
    };
    const firstCss = path.join(root, 'batfish-styles-aaa.css');
    const secondCss = path.join(root, 'batfish-styles-bbb.css');
    fs.writeFileSync(firstCss, '.a { color: red; }');
    fs.writeFileSync(secondCss, '.a { color: blue; }');

    expect(shouldUsePageCacheCssUrlPlaceholder(config, firstCss)).toBe(true);
    const first = computePageCacheKeys(config, {
      assets,
      clientChunkHashes: { home: 'home-a', guide: 'guide-a' },
      cssFilename: firstCss,
      cssUrlPlaceholder: true,
      routes
    });
    const second = computePageCacheKeys(config, {
      assets,
      clientChunkHashes: { home: 'home-a', guide: 'guide-a' },
      cssFilename: secondCss,
      cssUrlPlaceholder: true,
      routes
    });
    expect(second).toEqual(first);

    const nonPlaceholderFirst = computePageCacheKeys(config, {
      assets,
      clientChunkHashes: { home: 'home-a', guide: 'guide-a' },
      cssFilename: firstCss,
      routes
    });
    const nonPlaceholderSecond = computePageCacheKeys(config, {
      assets,
      clientChunkHashes: { home: 'home-a', guide: 'guide-a' },
      cssFilename: secondCss,
      routes
    });
    expect(nonPlaceholderSecond['/base/']).not.toBe(
      nonPlaceholderFirst['/base/']
    );
  });

  test('checks page cache completeness and restores every cached page', async () => {
    const config = createConfig();
    const cacheDirectory = getPageCacheDirectory(config);
    const routes = [
      { path: '/base/', chunkName: 'home', is404: false },
      { path: '/base/guide/', chunkName: 'guide', is404: false },
      { path: '/base/404/', chunkName: 'not-found', is404: true }
    ];
    const routeKeys = {
      '/base/': 'home-key',
      '/base/guide/': 'guide-key',
      '/base/404/': 'not-found-key'
    };
    expect(await isPageCacheComplete(cacheDirectory, routeKeys, routes)).toBe(
      false
    );
    expect(await isPageCacheComplete(cacheDirectory, {}, [])).toBe(false);

    fs.mkdirSync(cacheDirectory, { recursive: true });
    fs.writeFileSync(
      path.join(cacheDirectory, 'home-key.html'),
      `<script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script><link href="${PAGE_CACHE_CSS_URL_PLACEHOLDER}" /><div>home</div>`
    );
    fs.writeFileSync(
      path.join(cacheDirectory, 'guide-key.html'),
      `<script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script><div>guide</div>`
    );
    expect(await isPageCacheComplete(cacheDirectory, routeKeys, routes)).toBe(
      false
    );
    fs.writeFileSync(
      path.join(cacheDirectory, 'not-found-key.html'),
      `<div>missing</div>`
    );
    expect(await isPageCacheComplete(cacheDirectory, routeKeys, routes)).toBe(
      true
    );
    expect(getCachedPageOutputFilePath(routes[2], config)).toBe(
      path.join(outDir, '404.html')
    );

    fs.rmSync(outDir, { recursive: true, force: true });
    const result = await restoreCachedPages({
      batfishConfig: config,
      cacheDirectory,
      routeKeys,
      routes,
      manifestJs: 'window.__manifest__ = 1;',
      cssUrl: '/base/assets/styles-new.css',
      cssUrlPlaceholder: true
    });
    expect(result).toEqual({
      totalPages: 3,
      renderedFiles: [],
      renderedPages: []
    });
    expect(fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')).toBe(
      '<script>window.__manifest__ = 1;</script><link href="/base/assets/styles-new.css" /><div>home</div>'
    );
    expect(
      fs.readFileSync(path.join(outDir, 'guide', 'index.html'), 'utf8')
    ).toBe('<script>window.__manifest__ = 1;</script><div>guide</div>');
    expect(fs.readFileSync(path.join(outDir, '404.html'), 'utf8')).toBe(
      '<div>missing</div>'
    );
  });

  test('disables the CSS URL placeholder when CSS is inlined', () => {
    const config = createConfig({
      production: true,
      inlineCss: true
    });
    const cssPath = path.join(root, 'batfish-styles-aaa.css');
    fs.writeFileSync(cssPath, '.a { color: red; }');
    expect(shouldUsePageCacheCssUrlPlaceholder(config, cssPath)).toBe(false);
    expect(shouldUsePageCacheCssUrlPlaceholder(config, undefined)).toBe(false);
  });

  test('converts finalized inline CSS pages into reusable templates', () => {
    const html = `<html><head><link rel='stylesheet' href='/base/assets/styles-old.css' /><style>.a{color:red}</style></head><body><script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script></body></html>`;
    expect(
      convertFinalHtmlToTemplate(html, '/base/assets/styles-old.css')
    ).toBe(
      `<html><head><link rel='stylesheet' href='${PAGE_CACHE_CSS_URL_PLACEHOLDER}' />${constants.INLINE_CSS_MARKER}</head><body><script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script></body></html>`
    );
    expect(convertFinalHtmlToTemplate(html)).toContain(
      constants.INLINE_CSS_MARKER
    );
    expect(
      convertFinalHtmlToTemplate(html, '/base/assets/styles-other.css')
    ).toBeUndefined();
    expect(convertFinalHtmlToTemplate('<div>no style</div>')).toBeUndefined();
  });

  test('restores pages from the pre-inline CSS template cache', async () => {
    const config = createConfig({
      production: true,
      inlineCss: true
    });
    const templateCacheDirectory = getPageTemplateCacheDirectory(config);
    expect(templateCacheDirectory).toContain(
      path.join('html-cache', 'v3', 'templates')
    );
    const routes = [
      { path: '/base/', chunkName: 'home', is404: false },
      { path: '/base/guide/', chunkName: 'guide', is404: false }
    ];
    fs.mkdirSync(templateCacheDirectory, { recursive: true });
    fs.writeFileSync(
      path.join(templateCacheDirectory, 'home-template.html'),
      `<html><head><link rel='stylesheet' href='${PAGE_CACHE_CSS_URL_PLACEHOLDER}' />${constants.INLINE_CSS_MARKER}</head><body><script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script></body></html>`
    );
    fs.writeFileSync(
      path.join(templateCacheDirectory, 'guide-template.html'),
      `<html><head><link rel='stylesheet' href='${PAGE_CACHE_CSS_URL_PLACEHOLDER}' />${constants.INLINE_CSS_MARKER}</head><body>guide<script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script></body></html>`
    );
    fs.rmSync(outDir, { recursive: true, force: true });
    const result = await restoreTemplatePages({
      batfishConfig: config,
      templateCacheDirectory,
      templateRouteKeys: {
        '/base/': 'home-template',
        '/base/guide/': 'guide-template'
      },
      routeKeys: { '/base/': 'home-final', '/base/guide/': 'guide-final' },
      routes,
      cssUrl: '/base/assets/styles-new.css'
    });
    const homeFile = path.join(outDir, 'index.html');
    expect(result).toEqual({
      totalPages: 2,
      renderedFiles: [path.join(outDir, 'guide', 'index.html'), homeFile],
      renderedPages: [
        {
          routePath: '/base/',
          cacheKey: 'home-final',
          filePath: homeFile
        },
        {
          routePath: '/base/guide/',
          cacheKey: 'guide-final',
          filePath: path.join(outDir, 'guide', 'index.html')
        }
      ]
    });
    expect(fs.readFileSync(homeFile, 'utf8')).toBe(
      `<html><head><link rel='stylesheet' href='/base/assets/styles-new.css' />${constants.INLINE_CSS_MARKER}</head><body><script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script></body></html>`
    );
  });

  test('backfills missing template cache entries when restoring final pages', async () => {
    const config = createConfig({
      production: true,
      inlineCss: true
    });
    const cacheDirectory = getPageCacheDirectory(config);
    const templateCacheDirectory = getPageTemplateCacheDirectory(config);
    const routes = [{ path: '/base/', chunkName: 'home', is404: false }];
    const cssUrl = '/base/assets/styles-old.css';
    const finalHtml = `<html><head><link rel='stylesheet' href='${cssUrl}' /><style>.a{color:red}</style></head><body><script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script></body></html>`;
    fs.mkdirSync(cacheDirectory, { recursive: true });
    fs.writeFileSync(path.join(cacheDirectory, 'home-final.html'), finalHtml);
    fs.rmSync(outDir, { recursive: true, force: true });
    await restoreCachedPages({
      batfishConfig: config,
      cacheDirectory,
      routeKeys: { '/base/': 'home-final' },
      routes,
      manifestJs: 'window.__manifest__ = 1;',
      cssUrl,
      cssUrlPlaceholder: false,
      templateCache: {
        cacheDirectory: templateCacheDirectory,
        routeKeys: { '/base/': 'home-template' }
      }
    });
    expect(
      fs.readFileSync(
        path.join(templateCacheDirectory, 'home-template.html'),
        'utf8'
      )
    ).toBe(
      `<html><head><link rel='stylesheet' href='${PAGE_CACHE_CSS_URL_PLACEHOLDER}' />${constants.INLINE_CSS_MARKER}</head><body><script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script></body></html>`
    );
    expect(fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')).toBe(
      `<html><head><link rel='stylesheet' href='${cssUrl}' /><style>.a{color:red}</style></head><body><script>window.__manifest__ = 1;</script></body></html>`
    );

    fs.writeFileSync(
      path.join(templateCacheDirectory, 'home-template.html'),
      'existing-template'
    );
    await restoreCachedPages({
      batfishConfig: config,
      cacheDirectory,
      routeKeys: { '/base/': 'home-final' },
      routes,
      manifestJs: 'window.__manifest__ = 1;',
      cssUrl,
      cssUrlPlaceholder: false,
      templateCache: {
        cacheDirectory: templateCacheDirectory,
        routeKeys: { '/base/': 'home-template' }
      }
    });
    expect(
      fs.readFileSync(
        path.join(templateCacheDirectory, 'home-template.html'),
        'utf8'
      )
    ).toBe('existing-template');
  });

  test('stores CSS URL placeholders in page cache and injects the current CSS URL into final HTML', async () => {
    const config = createConfig();
    const cacheDirectory = getPageCacheDirectory(config);
    const htmlPath = path.join(outDir, 'index.html');
    fs.writeFileSync(
      htmlPath,
      `<link rel="stylesheet" href="${PAGE_CACHE_CSS_URL_PLACEHOLDER}" /><script>${PAGE_CACHE_MANIFEST_PLACEHOLDER}</script><div>page</div>`
    );
    await finalizeRenderedHtml({
      cacheDirectory,
      entries: [
        { routePath: '/base/', cacheKey: 'page-key', filePath: htmlPath }
      ],
      renderedFiles: [htmlPath],
      manifestJs: 'window.__manifest__ = "current";',
      cssUrl: '/base/assets/batfish-styles-new.css',
      cssUrlPlaceholder: true
    });
    expect(fs.readFileSync(htmlPath, 'utf8')).toBe(
      '<link rel="stylesheet" href="/base/assets/batfish-styles-new.css" /><script>window.__manifest__ = "current";</script><div>page</div>'
    );
    const cachedHtml = fs.readFileSync(
      path.join(cacheDirectory, 'page-key.html'),
      'utf8'
    );
    expect(cachedHtml).toContain(PAGE_CACHE_MANIFEST_PLACEHOLDER);
    expect(cachedHtml).toContain(PAGE_CACHE_CSS_URL_PLACEHOLDER);
  });
});
