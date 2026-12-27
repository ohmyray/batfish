// @ts-nocheck
'use strict';

import fs from 'fs';
import Module from 'module';
import path from 'path';
import UglifyJs from 'uglify-js';
import buildHtml from '../src/node/build-html';
import errorTypes from '../src/node/error-types';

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

vi.mock('../src/node/get-webpack-asset-absolute-path', () => {
  return { default: vi.fn(() => 'mock-asset-manifest-js-path') };
});

const mockStaticRenderPages = vi.fn(() => Promise.resolve());
const virtualStaticRenderPagesPath = path.join(
  MOCK_ASSETS_DIRECTORY,
  'static-render-pages.js'
);
const originalModuleLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === virtualStaticRenderPagesPath) {
    return { default: mockStaticRenderPages };
  }
  return originalModuleLoad.call(this, request, parent, isMain);
};

describe('buildHtml', () => {
  let batfishConfig;

  beforeEach(() => {
    batfishConfig = {
      outputDirectory: '/mock/output',
      publicAssetsPath: 'assets',
      siteBasePath: '/base',
      stylesheets: ['one.css', 'two.css']
    };
    vi.spyOn(fs, 'readFileSync').mockImplementation((filename) => {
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
    fs.readFileSync.mockRestore();
  });

  test('reads assets.json', () => {
    return buildHtml(batfishConfig, 'mock-stylesheet.css').then(() => {
      expect(fs.readFileSync).toHaveBeenCalledWith(
        path.join(MOCK_ASSETS_DIRECTORY, 'assets.json'),
        'utf8'
      );
    });
  });

  test('reads manifest', () => {
    return buildHtml(batfishConfig, 'mock-stylesheet.css').then(() => {
      expect(fs.readFileSync).toHaveBeenCalledWith(
        MOCK_MANIFEST_JS_PATH,
        'utf8'
      );
    });
  });

  test('uglifies manifest', () => {
    return buildHtml(batfishConfig, 'mock-stylesheet.css').then(() => {
      expect(UglifyJs.minify).toHaveBeenCalledWith(MOCK_MANIFEST_JS);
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

  test('handles errors when reading assets.json', () => {
    const expectedError = new Error();
    fs.readFileSync.mockImplementation((filename) => {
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
    fs.readFileSync.mockImplementation((filename) => {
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
