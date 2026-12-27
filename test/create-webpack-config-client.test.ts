// @ts-nocheck
'use strict';

import path from 'path';
import createWebpackConfigClient from '../src/node/create-webpack-config-client';
import createWebpackConfigBase from '../src/node/create-webpack-config-base';
import validateConfig from '../src/node/validate-config';
import projectRootSerializer from './test-util/project-root-serializer';

vi.mock('../src/node/create-webpack-config-base', () => {
  return {
    default: vi.fn(() => Promise.resolve({ createdWebpackConfigBase: true }))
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

expect.addSnapshotSerializer(projectRootSerializer);

function createBatfishConfig(options) {
  return validateConfig(
    Object.assign(
      {
        pagesDirectory: path.join(__dirname, './fixtures/get-pages-data')
      },
      options
    )
  );
}

describe('createWebpackConfigClient', () => {
  test('creates a base config', () => {
    const batfishConfig = createBatfishConfig();
    return createWebpackConfigClient(batfishConfig).then((webpackConfig) => {
      expect(createWebpackConfigBase).toHaveBeenCalledTimes(1);
      expect(createWebpackConfigBase).toHaveBeenCalledWith(batfishConfig, {
        target: 'browser'
      });
      expect(webpackConfig.createdWebpackConfigBase).toBe(true);
    });
  });

  test('default Webpack config', () => {
    return createWebpackConfigClient(createBatfishConfig()).then(
      (webpackConfig) => {
        expect(webpackConfig).toMatchSnapshot();
      }
    );
  });

  test('default production Webpack config', () => {
    return createWebpackConfigClient(
      createBatfishConfig({ production: true })
    ).then((webpackConfig) => {
      expect(webpackConfig).toMatchSnapshot();
    });
  });

  test('vendor cache group matches node_modules modules', () => {
    return createWebpackConfigClient(createBatfishConfig()).then(
      (webpackConfig) => {
        const vendorGroup =
          webpackConfig.optimization.splitChunks.cacheGroups.vendor;
        expect(
          vendorGroup.test.test(
            path.join(
              path.sep,
              'project',
              'node_modules',
              'react-dom',
              'index.js'
            )
          )
        ).toBe(true);
        expect(
          vendorGroup.test.test(path.join(__dirname, 'fixtures', 'app.js'))
        ).toBe(false);
      }
    );
  });

  test('with all Batfish config options that make a difference', () => {
    const batfishConfig = createBatfishConfig({
      includePromisePolyfill: false,
      vendorModules: ['pigman', 'revenge-of-pigman'],
      outputDirectory: path.join(__dirname, './fake/output/directory'),
      inlineJs: [
        { filename: path.join(__dirname, './sea-creatures.js') },
        { filename: path.join(__dirname, './land-creatures.js') }
      ],
      webpackConfigClientTransform: (x) => {
        x.underwentClientTransform = true;
        return x;
      }
    });
    return createWebpackConfigClient(batfishConfig).then((webpackConfig) => {
      expect(webpackConfig).toMatchSnapshot();
    });
  });
});
