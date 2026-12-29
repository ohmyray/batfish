'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  computeHtmlCacheKey,
  computePageCacheKeys,
  finalizeRenderedHtml,
  getPageCacheDirectory,
  PAGE_CACHE_CSS_URL_PLACEHOLDER,
  PAGE_CACHE_MANIFEST_PLACEHOLDER,
  prunePageCache,
  restoreHtmlCache,
  saveHtmlCache,
  shouldUsePageCacheCssUrlPlaceholder
} from '../packages/core/src/build/html-cache';

describe('incremental HTML cache', () => {
  let root: string;
  let outputDirectory: string;
  let temporaryDirectory: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-html-cache-'));
    outputDirectory = path.join(root, 'output');
    temporaryDirectory = path.join(root, 'tmp');
    fs.mkdirSync(path.join(outputDirectory, 'guide'), { recursive: true });
    fs.mkdirSync(temporaryDirectory, { recursive: true });
    fs.writeFileSync(path.join(outputDirectory, 'index.html'), 'index');
    fs.writeFileSync(
      path.join(outputDirectory, 'guide', 'index.html'),
      'guide'
    );
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function createConfig(extra: Record<string, any> = {}): any {
    return {
      outputDirectory,
      temporaryDirectory,
      siteBasePath: '/base/',
      publicAssetsPath: 'assets',
      production: true,
      spa: false,
      staticHtmlInlineDeferCss: false,
      stylesheets: ['styles.css'],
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

    fs.rmSync(outputDirectory, { recursive: true, force: true });
    fs.mkdirSync(outputDirectory, { recursive: true });

    expect(await restoreHtmlCache(config, key)).toBe(true);
    expect(
      fs.readFileSync(path.join(outputDirectory, 'index.html'), 'utf8')
    ).toBe('index');
    expect(
      fs.readFileSync(path.join(outputDirectory, 'guide', 'index.html'), 'utf8')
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
    const htmlPath = path.join(outputDirectory, 'index.html');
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

  test('disables the CSS URL placeholder when CSS is inlined', () => {
    const config = createConfig({
      production: true,
      staticHtmlInlineDeferCss: true
    });
    const cssPath = path.join(root, 'batfish-styles-aaa.css');
    fs.writeFileSync(cssPath, '.a { color: red; }');
    expect(shouldUsePageCacheCssUrlPlaceholder(config, cssPath)).toBe(false);
    expect(shouldUsePageCacheCssUrlPlaceholder(config, undefined)).toBe(false);
  });

  test('stores CSS URL placeholders in page cache and injects the current CSS URL into final HTML', async () => {
    const config = createConfig();
    const cacheDirectory = getPageCacheDirectory(config);
    const htmlPath = path.join(outputDirectory, 'index.html');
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
