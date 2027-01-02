import mkdirp from 'mkdirp';
import os from 'os';
import path from 'path';
import fs from 'fs';
import stripAnsi from 'strip-ansi';
import pathType from 'path-type';
import validateConfig from '../../../packages/core/src/config/validate-config';
import errorTypes from '../../../packages/core/src/shared/errors/error-types';
import projectRootSerializer from '../../test-util/project-root-serializer';
import nodeModulesPathSerializer from '../../test-util/node-modules-path-serializer';
import normalizeSnapshotPaths from '../../test-util/normalize-snapshot-paths';
import { asMock } from '../../test-util/mock';
const mockmkdirp = asMock(mkdirp);
const mockpathType = asMock(pathType);
const mockfs = asMock(fs);

expect.addSnapshotSerializer(projectRootSerializer);
expect.addSnapshotSerializer(nodeModulesPathSerializer);

vi.mock('mkdirp', () => {
  return {
    default: {
      sync: vi.fn()
    }
  };
});

vi.mock('path-type', () => {
  return {
    default: {
      isDirectorySync: vi.fn(() => true),
      isFileSync: vi.fn(() => true)
    }
  };
});

const projectDirectory = '/my-project';

describe('validateConfig', () => {
  beforeEach(() => {
    const realFsExistsSync = mockfs.existsSync;
    // Allow for the test projectDirectory to work when checking if files exist.
    vi.spyOn(mockfs, 'existsSync').mockImplementation((input) => {
      if (input === `${projectDirectory}/src/pages`) {
        return true;
      }
      return realFsExistsSync(input);
    });
  });

  afterEach(() => {
    mockfs.existsSync.mockRestore();
  });

  test('defaults', () => {
    const config = validateConfig(undefined as any, projectDirectory);
    expect(normalizeSnapshotPaths(config)).toMatchSnapshot();
  });

  test('accepts PostCSS 8 plugin objects in postcss.plugins', () => {
    const plugin = { postcssPlugin: 'test-plugin' };
    const config = validateConfig(
      { postcss: { plugins: [plugin] } },
      projectDirectory
    );
    expect(config.postcss.plugins).toEqual([plugin]);
  });

  test('resolves grouped tool options while keeping group defaults', () => {
    const plugin = () => {};
    const config = validateConfig(
      {
        webpack: {
          loaders: [{ test: /\.txt$/ }],
          static: { ignore: /ignored/ }
        },
        babel: {
          plugins: [plugin]
        },
        postcss: {
          plugins: []
        }
      },
      projectDirectory
    );

    expect(config.webpack).toEqual({
      loaders: [{ test: /\.txt$/ }],
      static: {
        ignore: /ignored/,
        stubComponents: []
      },
      stats: false
    });
    expect(config.babel.plugins).toEqual([plugin]);
    expect(config.babel.presets).toEqual([]);
    expect(config.babel.include).toEqual([]);
    expect(config.babel.exclude).toEqual(/[/\\\\]node_modules[/\\\\]/);
    expect(config.postcss.plugins).toEqual([]);
    expect(config.markdown).toEqual({});
  });

  test('resolves router, pages, and devtool groups with group defaults', () => {
    const config = validateConfig(
      {
        router: {
          links: false,
          progress: false
        },
        pages: {
          include: ['docs', '/api'],
          copy: ['static/**/*.md'],
          ignore: ['**/*.txt']
        },
        devtool: {
          development: 'inline-source-map'
        }
      },
      projectDirectory
    );

    expect(config.router).toEqual({
      links: false,
      prefetch: true,
      progress: false,
      scrollRestoration: true
    });
    expect(config.pages).toEqual({
      include: ['/docs/', '/api/'],
      copy: ['static/**/*.md'],
      ignore: ['**/*.txt']
    });
    expect(config.devtool).toEqual({
      development: 'inline-source-map',
      production: false
    });
  });

  test('rejects removed flat configuration names', () => {
    expect.hasAssertions();
    try {
      validateConfig(
        {
          siteBasePath: '/old',
          pagesDirectory: 'src/pages',
          hijackLinks: false,
          webpackStats: true
        } as any,
        projectDirectory
      );
    } catch (error: any) {
      expect(error instanceof errorTypes.ConfigValidationError).toBe(true);
      expect(error.messages.map(stripAnsi).sort()).toEqual([
        'hijackLinks is not a valid configuration property.',
        'pagesDirectory is not a valid configuration property.',
        'siteBasePath is not a valid configuration property.',
        'webpackStats is not a valid configuration property.'
      ]);
    }
  });

  test('accepts Cordis plugin components in plugins', () => {
    const plugin = { name: 'test-plugin', apply: () => {} };
    const config = validateConfig(
      { plugins: [plugin] } as any,
      projectDirectory
    );
    expect(config.plugins).toEqual([plugin]);
  });

  test('rejects non-object Cordis plugins', () => {
    expect.hasAssertions();
    try {
      validateConfig({ plugins: ['not-a-plugin'] } as any, projectDirectory);
    } catch (error: any) {
      expect(error instanceof errorTypes.ConfigValidationError).toBe(true);
      expect(error.messages.map(stripAnsi)).toEqual([
        'plugins must be an array of Cordis plugins.'
      ]);
    }
  });

  test('non-existent configuration properties fails', () => {
    const invalidPropertiesConfig = {
      fakeProduction: true,
      fakePort: 1337,
      fakeExternalStylesheets: null
    };
    expect.hasAssertions();
    try {
      validateConfig(invalidPropertiesConfig as any);
    } catch (error: any) {
      expect(error instanceof errorTypes.ConfigValidationError).toBe(true);
      expect(error.messages.map(stripAnsi).sort()).toEqual([
        'fakeExternalStylesheets is not a valid configuration property.',
        'fakePort is not a valid configuration property.',
        'fakeProduction is not a valid configuration property.'
      ]);
    }
  });

  test('invalid configuration values fail', () => {
    // This is not a comprehensive test of all possible failures.
    // It tests enough of configSchema to verify that it is working as expected.
    const invalidValuesConfig = {
      base: 7,
      browsers: ['foo', ['bar', 'baz']],
      data: {
        high: 'up'
      },
      production: 'please',
      strictPort: 'yes'
    };
    expect.hasAssertions();
    try {
      validateConfig(invalidValuesConfig as any);
    } catch (error: any) {
      expect(error instanceof errorTypes.ConfigValidationError).toBe(true);
      expect(error.messages.map(stripAnsi).sort()).toEqual([
        'base must be a string.',
        'browsers must be a string or array of strings.',
        'data must be an object whose values are functions.',
        'production must be a boolean.',
        'strictPort must be a boolean.'
      ]);
    }
  });

  test('cacheDir is created without deleting generated files used by a running server', () => {
    const tempProject = mockfs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-validate-config-')
    );
    try {
      mockfs.mkdirSync(path.join(tempProject, 'src', 'pages'), {
        recursive: true
      });
      const cacheDir = path.join(
        tempProject,
        'node_modules',
        '.cache',
        'batfish'
      );
      mockfs.mkdirSync(path.join(cacheDir, 'data'), {
        recursive: true
      });
      mockfs.writeFileSync(path.join(cacheDir, 'batfish-context.js'), '');
      mockfs.writeFileSync(path.join(cacheDir, '_index.js'), '');
      mockfs.writeFileSync(path.join(cacheDir, '.hidden'), 'hidden');

      const result = validateConfig(undefined as any, tempProject);
      expect(mockmkdirp.sync).toHaveBeenCalledWith(result.cacheDir);
      expect(mockfs.existsSync(path.join(cacheDir, 'batfish-context.js'))).toBe(
        true
      );
      expect(mockfs.existsSync(path.join(cacheDir, '_index.js'))).toBe(true);
      expect(mockfs.existsSync(path.join(cacheDir, '.hidden'))).toBe(true);
      expect(mockfs.existsSync(path.join(cacheDir, 'data'))).toBe(true);
    } finally {
      mockfs.rmSync(tempProject, { recursive: true, force: true });
    }
  });

  test('skips cacheDir cleanup when requested', () => {
    validateConfig(undefined as any, projectDirectory, {
      prepareTemporaryDirectory: false
    });
    expect(mockmkdirp.sync).not.toHaveBeenCalled();
  });

  test('processed origin does not end with a slash', () => {
    expect(
      validateConfig(
        {
          origin: 'https://www.mapbox.com/'
        },
        projectDirectory
      )
    ).toHaveProperty('origin', 'https://www.mapbox.com');

    expect(
      validateConfig(
        {
          origin: 'https://www.mapbox.com'
        },
        projectDirectory
      )
    ).toHaveProperty('origin', 'https://www.mapbox.com');
  });

  test('assetsDir should be configurable', () => {
    expect(validateConfig(undefined as any, projectDirectory)).toHaveProperty(
      'assetsDir',
      '/assets'
    );

    expect(
      validateConfig(
        {
          assetsDir: '/site_assets'
        },
        projectDirectory
      )
    ).toHaveProperty('assetsDir', '/site_assets');
  });

  test('if devBrowsers is false, even non-production build uses browsers to configure autoprefixer', () => {
    const config = validateConfig(
      { devBrowsers: false, production: false },
      projectDirectory
    );
    expect(config.postcss.plugins[0]).toMatchObject({
      postcssPlugin: 'autoprefixer',
      browsers: config.browsers
    });
  });

  test('if devBrowsers is not false, it is still ignored in production build when configuring autoprefixer', () => {
    const config = validateConfig(
      { devBrowsers: 'Chrome >= 60', production: true },
      projectDirectory
    );
    expect(config.postcss.plugins[0]).toMatchObject({
      postcssPlugin: 'autoprefixer',
      browsers: config.browsers
    });
  });

  test('if devBrowsers is not false, it is used in non-production build to configure autoprefixer', () => {
    const config = validateConfig(
      { devBrowsers: 'Chrome >= 60', production: false },
      projectDirectory
    );
    expect(config.postcss.plugins[0]).toMatchObject({
      postcssPlugin: 'autoprefixer',
      browsers: 'Chrome >= 60'
    });
  });

  test('processed base does not end with a slash unless it is only a slash', () => {
    expect(
      validateConfig(
        {
          base: 'about/team/'
        },
        projectDirectory
      )
    ).toHaveProperty('base', '/about/team');

    expect(
      validateConfig(
        {
          base: 'about/team'
        },
        projectDirectory
      )
    ).toHaveProperty('base', '/about/team');

    expect(
      validateConfig(
        {
          base: '/'
        },
        projectDirectory
      )
    ).toHaveProperty('base', '/');
  });

  test('processed base always starts with a slash', () => {
    expect(
      validateConfig(
        {
          base: 'about/team/'
        },
        projectDirectory
      )
    ).toHaveProperty('base', '/about/team');

    expect(
      validateConfig(
        {
          base: '/about/team'
        },
        projectDirectory
      )
    ).toHaveProperty('base', '/about/team');

    expect(
      validateConfig(
        {
          base: '/'
        },
        projectDirectory
      )
    ).toHaveProperty('base', '/');
  });

  test('assetsInclude transform function', () => {
    expect(
      validateConfig(
        {
          assetsInclude: (defaults) => defaults.concat('svg')
        },
        projectDirectory
      )
    ).toHaveProperty('assetsInclude', [
      'jpeg',
      'jpg',
      'png',
      'gif',
      'webp',
      'mp4',
      'webm',
      'woff',
      'woff2',
      'svg'
    ]);
  });

  test('styles file paths must exist', () => {
    expect.hasAssertions();
    mockpathType.isFileSync.mockImplementation((input: any) => {
      return !/does-not-exist/.test(input);
    });
    try {
      validateConfig({
        styles: [
          'https://www.mapbox.com/chunk-lite.css',
          path.join(__dirname, 'src/pages/**/*.css'),
          path.join(__dirname, 'does-not-exist.css')
        ]
      });
    } catch (error: any) {
      expect(error instanceof errorTypes.ConfigValidationError).toBe(true);
      expect(error.messages.length).toBe(1);
      expect(stripAnsi(error.messages[0])).toMatch(
        'does-not-exist.css does not point to an existing file'
      );
    }
  });

  test('pages.include globs are normalized to match URL paths', () => {
    const validated = validateConfig(
      {
        base: '/basepath',
        pages: {
          include: [
            'foo',
            '/bar',
            'foo/bar/**',
            'foo/**/baz/*',
            'foo/baz',
            'foo/ba*',
            '/basepath/foo/bar'
          ]
        }
      },
      projectDirectory
    );
    expect(validated.pages.include).toEqual([
      '/basepath/foo/',
      '/basepath/bar/',
      '/basepath/foo/bar/**',
      '/basepath/foo/**/baz/*',
      '/basepath/foo/baz/',
      '/basepath/foo/ba*',
      '/basepath/foo/bar/'
    ]);
  });
});
