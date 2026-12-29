'use strict';

import fs from 'fs';
import Module from 'module';
import path from 'path';
import UglifyJs from 'uglify-js';
import buildHtml from '../packages/core/src/build/build-html';
import errorTypes from '../packages/core/src/shared/error-types';
import { asMock } from './test-util/mock';
const mockfs = asMock(fs);
const mockModule = asMock(Module);
const mockUglifyJs = asMock(UglifyJs);

const MOCK_ASSETS_DIRECTORY = '/mock/output/assets';
const MOCK_MANIFEST_JS_PATH = 'mock-asset-manifest-js-path';
const MOCK_MANIFEST_JS = 'mock-asset-manifest-js-content';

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

vi.mock('../packages/core/src/webpack/get-webpack-asset-absolute-path', () => {
  return { default: vi.fn(() => 'mock-asset-manifest-js-path') };
});

const mockStaticRenderPages = vi.fn<(...args: any[]) => Promise<void>>(() =>
  Promise.resolve()
);
const virtualStaticRenderPagesPath = path.join(
  MOCK_ASSETS_DIRECTORY,
  'static-render-pages.js'
);
const originalModuleLoad = mockModule._load;
mockModule._load = function (request: any, parent: any, isMain: any) {
  if (request === virtualStaticRenderPagesPath) {
    return { default: mockStaticRenderPages };
  }
  return originalModuleLoad.call(this, request, parent, isMain);
};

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

  test('runs the compiled static-render-pages.js', () => {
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

  test('catches errors parsing compiled static-render-pages.js', () => {
    const expectedError = new Error();

    mockStaticRenderPages.mockImplementation(() => {
      throw expectedError;
    });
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

  test('catches errors executing compiled static-render-pages.js', () => {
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
