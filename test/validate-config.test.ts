// @ts-nocheck
'use strict';

import mkdirp from 'mkdirp';
import os from 'os';
import path from 'path';
import fs from 'fs';
import stripAnsi from 'strip-ansi';
import pathType from 'path-type';
import autoprefixer from 'autoprefixer';
import validateConfig from '../src/node/validate-config';
import errorTypes from '../src/node/error-types';
import projectRootSerializer from './test-util/project-root-serializer';
import nodeModulesPathSerializer from './test-util/node-modules-path-serializer';
import normalizeSnapshotPaths from './test-util/normalize-snapshot-paths';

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

// Mock autoprefixer so we can check which arguments it is passed.
vi.mock('autoprefixer', () => ({ default: vi.fn(() => () => {}) }));

describe('validateConfig', () => {
  const projectDirectory = '/my-project';

  beforeEach(() => {
    const realFsExistsSync = fs.existsSync;
    // Allow for the test projectDirectory to work when checking if files exist.
    vi.spyOn(fs, 'existsSync').mockImplementation((input) => {
      if (input === `${projectDirectory}/src/pages`) {
        return true;
      }
      return realFsExistsSync(input);
    });
  });

  afterEach(() => {
    fs.existsSync.mockRestore();
  });

  test('defaults', () => {
    const config = validateConfig(undefined, projectDirectory);
    expect(normalizeSnapshotPaths(config)).toMatchSnapshot();
  });

  test('accepts PostCSS 8 plugin objects in postcssPlugins', () => {
    const plugin = { postcssPlugin: 'test-plugin' };
    const config = validateConfig(
      { postcssPlugins: [plugin] },
      projectDirectory
    );
    expect(config.postcssPlugins).toEqual([plugin]);
  });

  test('accepts Cordis plugin components in plugins', () => {
    const plugin = { name: 'test-plugin', apply: () => {} };
    const config = validateConfig({ plugins: [plugin] }, projectDirectory);
    expect(config.plugins).toEqual([plugin]);
  });

  test('rejects non-object Cordis plugins', () => {
    expect.hasAssertions();
    try {
      validateConfig({ plugins: ['not-a-plugin'] }, projectDirectory);
    } catch (error) {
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
      validateConfig(invalidPropertiesConfig);
    } catch (error) {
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
      validateConfig(invalidValuesConfig);
    } catch (error) {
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
    const tempProject = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-validate-config-')
    );
    try {
      fs.mkdirSync(path.join(tempProject, 'src', 'pages'), { recursive: true });
      const temporaryDirectory = path.join(tempProject, '_batfish_tmp');
      fs.mkdirSync(path.join(temporaryDirectory, 'data'), { recursive: true });
      fs.writeFileSync(path.join(temporaryDirectory, 'stale.js'), 'stale');
      fs.writeFileSync(path.join(temporaryDirectory, '.hidden'), 'hidden');

      const result = validateConfig(undefined, tempProject);
      expect(mkdirp.sync).toHaveBeenCalledWith(result.temporaryDirectory);
      expect(fs.existsSync(path.join(temporaryDirectory, 'stale.js'))).toBe(
        false
      );
      expect(fs.existsSync(path.join(temporaryDirectory, '.hidden'))).toBe(
        false
      );
      expect(fs.existsSync(path.join(temporaryDirectory, 'data'))).toBe(true);
    } finally {
      fs.rmSync(tempProject, { recursive: true, force: true });
    }
  });

  test('skips temporaryDirectory cleanup when requested', () => {
    validateConfig(undefined, projectDirectory, {
      prepareTemporaryDirectory: false
    });
    expect(mkdirp.sync).not.toHaveBeenCalled();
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
    expect(validateConfig(undefined, projectDirectory)).toHaveProperty(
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
    expect(autoprefixer.mock.calls[0][0]).toEqual({
      overrideBrowserslist: config.browserslist
    });
  });

  test('if devBrowserslist is not false, it is still ignored in production build when configuring autoprefixer', () => {
    const config = validateConfig(
      { devBrowserslist: 'Chrome >= 60', production: true },
      projectDirectory
    );
    expect(autoprefixer.mock.calls[0][0]).toEqual({
      overrideBrowserslist: config.browserslist
    });
  });

  test('if devBrowserslist is not false, it is used in non-production build to configure autoprefixer', () => {
    validateConfig(
      { devBrowserslist: 'Chrome >= 60', production: false },
      projectDirectory
    );
    expect(autoprefixer.mock.calls[0][0]).toEqual({
      overrideBrowserslist: 'Chrome >= 60'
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
    pathType.isFileSync.mockImplementation((input) => {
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
    } catch (error) {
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
