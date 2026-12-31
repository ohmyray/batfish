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
    expect(config.markdownOptions).toEqual({});
  });

  test('accepts legacy flat tool options as compatibility aliases', () => {
    const plugin = () => {};
    const config = validateConfig(
      {
        webpackLoaders: [{ test: /\.txt$/ }],
        webpackStaticStubReactComponent: ['/component.js'],
        webpackConfigClientTransform: (input: any) => input,
        webpackStats: true,
        babelPlugins: [plugin],
        babelPresetEnvOptions: { modules: false },
        postcssPlugins: [],
        jsxtremeMarkdownOptions: { precompile: true }
      },
      projectDirectory
    );

    expect(config.webpack.loaders).toEqual([{ test: /\.txt$/ }]);
    expect(config.webpack.static.stubComponents).toEqual(['/component.js']);
    expect(config.webpack.stats).toBe(true);
    expect(typeof config.webpack.clientTransform).toBe('function');
    expect(config.babel.plugins).toEqual([plugin]);
    expect(config.babel.presetEnv).toEqual({ modules: false });
    expect(config.postcss.plugins).toEqual([]);
    expect(config.markdownOptions).toEqual({ precompile: true });
  });

  test('rejects conflicting canonical and legacy tool options', () => {
    expect.hasAssertions();
    try {
      validateConfig(
        {
          webpack: { stats: true },
          webpackStats: false
        },
        projectDirectory
      );
    } catch (error: any) {
      expect(error instanceof errorTypes.ConfigValidationError).toBe(true);
      expect(error.messages.map(stripAnsi)).toEqual([
        'Configuration sets both "webpack.stats" and the legacy key "webpackStats". Keep only "webpack.stats".'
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
      siteBasePath: 7,
      browserslist: ['foo', ['bar', 'baz']],
      dataSelectors: {
        high: 'up'
      },
      production: 'please'
    };
    expect.hasAssertions();
    try {
      validateConfig(invalidValuesConfig as any);
    } catch (error: any) {
      expect(error instanceof errorTypes.ConfigValidationError).toBe(true);
      expect(error.messages.map(stripAnsi).sort()).toEqual([
        'browserslist must be a string or array of strings.',
        'dataSelectors must be an object whose values are functions.',
        'production must be a boolean.',
        'siteBasePath must be a string.'
      ]);
    }
  });

  test('temporaryDirectory is created and cleared', () => {
    const tempProject = mockfs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-validate-config-')
    );
    try {
      mockfs.mkdirSync(path.join(tempProject, 'src', 'pages'), {
        recursive: true
      });
      const temporaryDirectory = path.join(tempProject, '_batfish_tmp');
      mockfs.mkdirSync(path.join(temporaryDirectory, 'data'), {
        recursive: true
      });
      mockfs.writeFileSync(path.join(temporaryDirectory, 'stale.js'), 'stale');
      mockfs.writeFileSync(path.join(temporaryDirectory, '.hidden'), 'hidden');

      const result = validateConfig(undefined as any, tempProject);
      expect(mockmkdirp.sync).toHaveBeenCalledWith(result.temporaryDirectory);
      expect(mockfs.existsSync(path.join(temporaryDirectory, 'stale.js'))).toBe(
        false
      );
      expect(mockfs.existsSync(path.join(temporaryDirectory, '.hidden'))).toBe(
        false
      );
      expect(mockfs.existsSync(path.join(temporaryDirectory, 'data'))).toBe(
        true
      );
    } finally {
      mockfs.rmSync(tempProject, { recursive: true, force: true });
    }
  });

  test('skips temporaryDirectory cleanup when requested', () => {
    validateConfig(undefined as any, projectDirectory, {
      prepareTemporaryDirectory: false
    });
    expect(mockmkdirp.sync).not.toHaveBeenCalled();
  });

  test('processed siteOrigin does not end with a slash', () => {
    expect(
      validateConfig(
        {
          siteOrigin: 'https://www.mapbox.com/'
        },
        projectDirectory
      )
    ).toHaveProperty('siteOrigin', 'https://www.mapbox.com');

    expect(
      validateConfig(
        {
          siteOrigin: 'https://www.mapbox.com'
        },
        projectDirectory
      )
    ).toHaveProperty('siteOrigin', 'https://www.mapbox.com');
  });

  test('publicAssetsPath should be configurable', () => {
    expect(validateConfig(undefined as any, projectDirectory)).toHaveProperty(
      'publicAssetsPath',
      '/assets'
    );

    expect(
      validateConfig(
        {
          publicAssetsPath: '/site_assets'
        },
        projectDirectory
      )
    ).toHaveProperty('publicAssetsPath', '/site_assets');
  });

  test('if devBrowserslist is false, even non-production build uses browserslist to configure autoprefixer', () => {
    const config = validateConfig(
      { devBrowserslist: false, production: false },
      projectDirectory
    );
    expect(config.postcss.plugins[0]).toMatchObject({
      postcssPlugin: 'autoprefixer',
      browsers: config.browserslist
    });
  });

  test('if devBrowserslist is not false, it is still ignored in production build when configuring autoprefixer', () => {
    const config = validateConfig(
      { devBrowserslist: 'Chrome >= 60', production: true },
      projectDirectory
    );
    expect(config.postcss.plugins[0]).toMatchObject({
      postcssPlugin: 'autoprefixer',
      browsers: config.browserslist
    });
  });

  test('if devBrowserslist is not false, it is used in non-production build to configure autoprefixer', () => {
    const config = validateConfig(
      { devBrowserslist: 'Chrome >= 60', production: false },
      projectDirectory
    );
    expect(config.postcss.plugins[0]).toMatchObject({
      postcssPlugin: 'autoprefixer',
      browsers: 'Chrome >= 60'
    });
  });

  test('processed siteBasePath does not end with a slash unless it is only a slash', () => {
    expect(
      validateConfig(
        {
          siteBasePath: 'about/team/'
        },
        projectDirectory
      )
    ).toHaveProperty('siteBasePath', '/about/team');

    expect(
      validateConfig(
        {
          siteBasePath: 'about/team'
        },
        projectDirectory
      )
    ).toHaveProperty('siteBasePath', '/about/team');

    expect(
      validateConfig(
        {
          siteBasePath: '/'
        },
        projectDirectory
      )
    ).toHaveProperty('siteBasePath', '/');
  });

  test('processed siteBasePath always starts with a slash', () => {
    expect(
      validateConfig(
        {
          siteBasePath: 'about/team/'
        },
        projectDirectory
      )
    ).toHaveProperty('siteBasePath', '/about/team');

    expect(
      validateConfig(
        {
          siteBasePath: '/about/team'
        },
        projectDirectory
      )
    ).toHaveProperty('siteBasePath', '/about/team');

    expect(
      validateConfig(
        {
          siteBasePath: '/'
        },
        projectDirectory
      )
    ).toHaveProperty('siteBasePath', '/');
  });

  test('fileLoaderExtensions transform function', () => {
    expect(
      validateConfig(
        {
          fileLoaderExtensions: (defaults) => defaults.concat('svg')
        },
        projectDirectory
      )
    ).toHaveProperty('fileLoaderExtensions', [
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

  test('stylesheets file paths must exist', () => {
    expect.hasAssertions();
    mockpathType.isFileSync.mockImplementation((input: any) => {
      return !/does-not-exist/.test(input);
    });
    try {
      validateConfig({
        stylesheets: [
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

  test('includePages globs ares normalized to match URL paths', () => {
    const validated = validateConfig(
      {
        siteBasePath: '/basepath',
        includePages: [
          'foo',
          '/bar',
          'foo/bar/**',
          'foo/**/baz/*',
          'foo/baz',
          'foo/ba*',
          '/basepath/foo/bar'
        ]
      },
      projectDirectory
    );
    expect(validated.includePages).toEqual([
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
