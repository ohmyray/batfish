import fs from 'fs';
import path from 'path';
import UglifyJs from 'uglify-js';
import buildHtml from '../../../packages/core/src/build/html/build-html';
import {
  restoreCachedPages,
  restoreTemplatePages
} from '../../../packages/core/src/build/cache/html-cache';
import errorTypes from '../../../packages/core/src/shared/errors/error-types';
import { asMock } from '../../test-util/mock';
const mockfs = asMock(fs);
const mockUglifyJs = asMock(UglifyJs);
const mockRestoreCachedPages = asMock(restoreCachedPages);
const mockRestoreTemplatePages = asMock(restoreTemplatePages);

const MOCK_ASSETS_DIRECTORY = '/mock/output/assets';
const MOCK_MANIFEST_JS_PATH = 'mock-asset-manifest-js-path';
const MOCK_MANIFEST_JS = 'mock-asset-manifest-js-content';

vi.mock(
  '../../../packages/core/src/build/cache/html-cache',
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import('../../../packages/core/src/build/cache/html-cache')
    >();
    return {
      ...actual,
      restoreCachedPages: vi.fn(() =>
        Promise.resolve({ totalPages: 0, renderedFiles: [], renderedPages: [] })
      ),
      restoreTemplatePages: vi.fn(() =>
        Promise.resolve({ totalPages: 0, renderedFiles: [], renderedPages: [] })
      )
    };
  }
);

vi.mock('uglify-js', () => {
  return {
    default: {
      minify: vi.fn(() => ({
        code: 'minified-js',
        error: null
      }))
    }
  };
});

vi.mock(
  '../../../packages/core/src/webpack/utils/get-webpack-asset-absolute-path',
  () => {
    return { default: vi.fn(() => 'mock-asset-manifest-js-path') };
  }
);

const { mockStaticRenderPages, mockLoadStaticRenderPages } = vi.hoisted(() => {
  const mockStaticRenderPages = vi.fn<(...args: any[]) => Promise<any>>(() =>
    Promise.resolve()
  );
  const mockLoadStaticRenderPages = vi.fn<(...args: any[]) => Promise<any>>(
    () => Promise.resolve(mockStaticRenderPages)
  );
  return { mockStaticRenderPages, mockLoadStaticRenderPages };
});
vi.mock(
  '../../../packages/core/src/build/html/load-static-render-pages',
  () => ({
    default: (...args: any[]) => mockLoadStaticRenderPages(...args)
  })
);

describe('buildHtml', () => {
  let batfishConfig: any;

  beforeEach(() => {
    batfishConfig = {
      outputDirectory: '/mock/output',
      publicAssetsPath: 'assets',
      siteBasePath: '/base',
      stylesheets: ['one.css', 'two.css']
    };
    vi.spyOn(mockfs, 'readFileSync').mockImplementation((filename: any) => {
      if (filename === path.join(MOCK_ASSETS_DIRECTORY, 'assets.json')) {
        return JSON.stringify({
          manifest: { js: 'mock-manifest.js' },
          app: { js: 'mock-app.js' },
          vendor: { js: 'mock-app.js' }
        });
      } else if (filename === MOCK_MANIFEST_JS_PATH) {
        return MOCK_MANIFEST_JS;
      }
    });
  });

  afterEach(() => {
    mockfs.readFileSync.mockRestore();
  });

  test('reads assets.json', () => {
    return buildHtml(batfishConfig, 'mock-stylesheet.css').then(() => {
      expect(mockfs.readFileSync).toHaveBeenCalledWith(
        path.join(MOCK_ASSETS_DIRECTORY, 'assets.json'),
        'utf8'
      );
    });
  });

  test('reads manifest', () => {
    return buildHtml(batfishConfig, 'mock-stylesheet.css').then(() => {
      expect(mockfs.readFileSync).toHaveBeenCalledWith(
        MOCK_MANIFEST_JS_PATH,
        'utf8'
      );
    });
  });

  test('uglifies manifest', () => {
    return buildHtml(batfishConfig, 'mock-stylesheet.css').then(() => {
      expect(mockUglifyJs.minify).toHaveBeenCalledWith(MOCK_MANIFEST_JS);
    });
  });

  test('runs the compiled static-render-pages.mjs', () => {
    return buildHtml(batfishConfig, 'mock-stylesheet.css').then(() => {
      expect(mockStaticRenderPages).toHaveBeenCalledTimes(1);
      expect(mockStaticRenderPages).toHaveBeenCalledWith(
        batfishConfig,
        {
          manifest: { js: 'mock-manifest.js' },
          app: { js: 'mock-app.js' },
          vendor: { js: 'mock-app.js' }
        },
        'minified-js',
        '/base/assets/mock-stylesheet.css'
      );
    });
  });

  test('skips re-minifying the already minified production manifest', () => {
    batfishConfig.production = true;
    mockUglifyJs.minify.mockClear();
    return buildHtml(batfishConfig, 'mock-stylesheet.css').then(() => {
      expect(mockUglifyJs.minify).not.toHaveBeenCalled();
      expect(mockStaticRenderPages.mock.calls[0][2]).toBe(MOCK_MANIFEST_JS);
    });
  });

  test('handles errors when reading assets.json', () => {
    const expectedError = new Error();
    mockfs.readFileSync.mockImplementation((filename: any) => {
      if (filename === path.join(MOCK_ASSETS_DIRECTORY, 'assets.json')) {
        throw expectedError;
      } else {
        return '';
      }
    });
    return expect(buildHtml(batfishConfig)).rejects.toBe(expectedError);
  });

  test('handles errors when reading man', () => {
    const expectedError = new Error();
    mockfs.readFileSync.mockImplementation((filename: any) => {
      if (filename === path.join(MOCK_ASSETS_DIRECTORY, 'assets.json')) {
        return JSON.stringify({ manifest: { js: 'mock-manifest.js' } });
      } else if (filename === MOCK_MANIFEST_JS_PATH) {
        throw expectedError;
      }
    });
    return expect(buildHtml(batfishConfig)).rejects.toBe(expectedError);
  });

  test('if there are no stylesheets, no cssUrl argument is passed to staticRenderPages', () => {
    batfishConfig.stylesheets = [];
    return buildHtml(batfishConfig).then(() => {
      expect(mockStaticRenderPages.mock.calls[0][3]).toBeUndefined();
    });
  });

  test('passes page cache options to staticRenderPages and returns the manifest', () => {
    const pageCache = {
      cacheDirectory: '/mock/html-cache/pages',
      routeKeys: { '/base/': 'page-key' }
    };
    const renderedResult = {
      totalPages: 1,
      renderedFiles: ['/mock/output/index.html'],
      renderedPages: [
        {
          routePath: '/base/',
          cacheKey: 'page-key',
          filePath: '/mock/output/index.html'
        }
      ]
    };
    mockStaticRenderPages.mockImplementationOnce(() =>
      Promise.resolve(renderedResult as any)
    );
    return buildHtml(batfishConfig, 'mock-stylesheet.css', {
      pageCache
    }).then((result: any) => {
      expect(mockStaticRenderPages).toHaveBeenCalledWith(
        batfishConfig,
        {
          manifest: { js: 'mock-manifest.js' },
          app: { js: 'mock-app.js' },
          vendor: { js: 'mock-app.js' }
        },
        'minified-js',
        '/base/assets/mock-stylesheet.css',
        { pageCache: { ...pageCache, cssUrlPlaceholder: true } }
      );
      expect(result).toMatchObject({
        ...renderedResult,
        manifestJs: 'minified-js',
        cssUrl: '/base/assets/mock-stylesheet.css',
        cssUrlPlaceholder: true
      });
    });
  });

  test('disables the CSS URL placeholder when CSS is inlined', () => {
    batfishConfig.production = true;
    batfishConfig.staticHtmlInlineDeferCss = true;
    const pageCache = {
      cacheDirectory: '/mock/html-cache/pages',
      routeKeys: { '/base/': 'page-key' }
    };
    mockStaticRenderPages.mockImplementationOnce(() =>
      Promise.resolve({ totalPages: 1, renderedFiles: [] } as any)
    );
    return buildHtml(batfishConfig, 'mock-stylesheet.css', {
      pageCache
    }).then((result: any) => {
      expect(mockStaticRenderPages).toHaveBeenCalledWith(
        batfishConfig,
        {
          manifest: { js: 'mock-manifest.js' },
          app: { js: 'mock-app.js' },
          vendor: { js: 'mock-app.js' }
        },
        'mock-asset-manifest-js-content',
        '/base/assets/mock-stylesheet.css',
        { pageCache: { ...pageCache, cssUrlPlaceholder: false } }
      );
      expect(result).toMatchObject({
        cssUrl: '/base/assets/mock-stylesheet.css',
        cssUrlPlaceholder: false
      });
    });
  });

  test('restores cached pages without loading static-render-pages.mjs', () => {
    const pageCache = {
      cacheDirectory: '/mock/html-cache/pages',
      routeKeys: { '/base/': 'page-key' }
    };
    const routes = [{ path: '/base/', chunkName: 'home', is404: false }];
    mockStaticRenderPages.mockClear();
    mockRestoreCachedPages.mockClear();
    mockRestoreCachedPages.mockResolvedValueOnce({
      totalPages: 1,
      renderedFiles: [],
      renderedPages: []
    } as any);
    return buildHtml(batfishConfig, 'mock-stylesheet.css', {
      pageCache,
      restoreCachedPagesOnly: true,
      routes
    }).then((result: any) => {
      expect(mockStaticRenderPages).not.toHaveBeenCalled();
      expect(mockRestoreCachedPages).toHaveBeenCalledWith({
        batfishConfig,
        cacheDirectory: pageCache.cacheDirectory,
        routeKeys: pageCache.routeKeys,
        routes,
        manifestJs: 'minified-js',
        cssUrl: '/base/assets/mock-stylesheet.css',
        cssUrlPlaceholder: true
      });
      expect(result).toMatchObject({
        totalPages: 1,
        renderedFiles: [],
        renderedPages: [],
        manifestJs: 'minified-js',
        cssUrl: '/base/assets/mock-stylesheet.css',
        cssUrlPlaceholder: true
      });
    });
  });

  test('passes inline CSS template cache options to staticRenderPages', () => {
    batfishConfig.production = true;
    batfishConfig.staticHtmlInlineDeferCss = true;
    const pageCache = {
      cacheDirectory: '/mock/html-cache/pages',
      routeKeys: { '/base/': 'page-key' },
      templateCacheDirectory: '/mock/html-cache/templates',
      templateRouteKeys: { '/base/': 'template-key' },
      inlineCssTemplate: true
    };
    mockStaticRenderPages.mockImplementationOnce(() =>
      Promise.resolve({ totalPages: 1, renderedFiles: [] } as any)
    );
    return buildHtml(batfishConfig, 'mock-stylesheet.css', {
      pageCache
    }).then(() => {
      expect(mockStaticRenderPages).toHaveBeenCalledWith(
        batfishConfig,
        expect.any(Object),
        'mock-asset-manifest-js-content',
        '/base/assets/mock-stylesheet.css',
        { pageCache: { ...pageCache, cssUrlPlaceholder: false } }
      );
    });
  });

  test('restores pages from template cache without loading static-render-pages.mjs', () => {
    batfishConfig.production = true;
    batfishConfig.staticHtmlInlineDeferCss = true;
    const pageCache = {
      cacheDirectory: '/mock/html-cache/pages',
      routeKeys: { '/base/': 'page-key' },
      templateCacheDirectory: '/mock/html-cache/templates',
      templateRouteKeys: { '/base/': 'template-key' },
      inlineCssTemplate: true
    };
    const routes = [{ path: '/base/', chunkName: 'home', is404: false }];
    mockStaticRenderPages.mockClear();
    mockRestoreTemplatePages.mockResolvedValueOnce({
      totalPages: 1,
      renderedFiles: ['/mock/output/index.html'],
      renderedPages: [
        {
          routePath: '/base/',
          cacheKey: 'page-key',
          filePath: '/mock/output/index.html'
        }
      ]
    } as any);
    return buildHtml(batfishConfig, 'mock-stylesheet.css', {
      pageCache,
      restoreTemplatePagesOnly: true,
      routes
    }).then((result: any) => {
      expect(mockStaticRenderPages).not.toHaveBeenCalled();
      expect(mockRestoreTemplatePages).toHaveBeenCalledWith({
        batfishConfig,
        templateCacheDirectory: pageCache.templateCacheDirectory,
        templateRouteKeys: pageCache.templateRouteKeys,
        routeKeys: pageCache.routeKeys,
        routes,
        cssUrl: '/base/assets/mock-stylesheet.css'
      });
      expect(result).toMatchObject({
        totalPages: 1,
        renderedFiles: ['/mock/output/index.html'],
        manifestJs: 'mock-asset-manifest-js-content',
        cssUrl: '/base/assets/mock-stylesheet.css',
        cssUrlPlaceholder: false
      });
    });
  });

  test('passes template cache to restoreCachedPages in inline mode', () => {
    batfishConfig.production = true;
    batfishConfig.staticHtmlInlineDeferCss = true;
    const pageCache = {
      cacheDirectory: '/mock/html-cache/pages',
      routeKeys: { '/base/': 'page-key' },
      templateCacheDirectory: '/mock/html-cache/templates',
      templateRouteKeys: { '/base/': 'template-key' },
      inlineCssTemplate: true
    };
    const routes = [{ path: '/base/', chunkName: 'home', is404: false }];
    mockStaticRenderPages.mockClear();
    mockRestoreCachedPages.mockClear();
    mockRestoreCachedPages.mockResolvedValueOnce({
      totalPages: 1,
      renderedFiles: [],
      renderedPages: []
    } as any);
    return buildHtml(batfishConfig, 'mock-stylesheet.css', {
      pageCache,
      restoreCachedPagesOnly: true,
      routes
    }).then(() => {
      expect(mockStaticRenderPages).not.toHaveBeenCalled();
      expect(mockRestoreCachedPages).toHaveBeenCalledWith({
        batfishConfig,
        cacheDirectory: pageCache.cacheDirectory,
        routeKeys: pageCache.routeKeys,
        routes,
        manifestJs: 'mock-asset-manifest-js-content',
        cssUrl: '/base/assets/mock-stylesheet.css',
        cssUrlPlaceholder: false,
        templateCache: {
          cacheDirectory: pageCache.templateCacheDirectory,
          routeKeys: pageCache.templateRouteKeys
        }
      });
    });
  });

  test('catches errors parsing compiled static-render-pages.mjs', () => {
    const expectedError = new Error();

    mockLoadStaticRenderPages.mockRejectedValueOnce(expectedError);
    return buildHtml(batfishConfig).then(
      () => {
        throw new Error('should have errored');
      },
      (error) => {
        expect(error).toBeInstanceOf(errorTypes.WebpackNodeParseError);
        expect(error.originalError).toBe(expectedError);
      }
    );
  });

  test('catches errors executing compiled static-render-pages.mjs', () => {
    const expectedError = new Error();

    mockStaticRenderPages.mockImplementation(() =>
      Promise.reject(expectedError)
    );
    return buildHtml(batfishConfig).then(
      () => {
        throw new Error('should have errored');
      },
      (error) => {
        expect(error).toBeInstanceOf(errorTypes.WebpackNodeExecutionError);
        expect(error.originalError).toBe(expectedError);
      }
    );
  });
});
