import path from 'path';
import createWebpackConfigClient from '../../../packages/core/src/webpack/config/create-webpack-config-client';
import createWebpackConfigBase from '../../../packages/core/src/webpack/config/create-webpack-config-base';
import validateConfig from '../../../packages/core/src/config/validate-config';
import projectRootSerializer from '../../test-util/project-root-serializer';
import { asMock } from '../../test-util/mock';
const testRoot = path.resolve(__dirname, '../..');
const mockcreateWebpackConfigClient = asMock(createWebpackConfigClient);
const mockcreateWebpackConfigBase = asMock(createWebpackConfigBase);
const mockvalidateConfig = asMock(validateConfig);

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-base',
  () => {
    return {
      default: vi.fn(() => Promise.resolve({ createdWebpackConfigBase: true }))
    };
  }
);

vi.mock('path-type', () => {
  return {
    default: {
      isDirectorySync: vi.fn(() => true),
      isFileSync: vi.fn(() => true)
    }
  };
});

expect.addSnapshotSerializer(projectRootSerializer);

function createBatfishConfig(options?: any): any {
  return mockvalidateConfig(
    Object.assign(
      {
        srcDir: path.join(testRoot, 'fixtures/get-pages-data')
      },
      options
    )
  );
}

describe('createWebpackConfigClient', () => {
  test('creates a base config', () => {
    const batfishConfig = createBatfishConfig();
    return mockcreateWebpackConfigClient(batfishConfig).then(
      (webpackConfig: any) => {
        expect(mockcreateWebpackConfigBase).toHaveBeenCalledTimes(1);
        expect(mockcreateWebpackConfigBase).toHaveBeenCalledWith(
          batfishConfig,
          {
            target: 'browser',
            devServer: false
          }
        );
        expect(webpackConfig.createdWebpackConfigBase).toBe(true);
      }
    );
  });

  test('default Webpack config', () => {
    return mockcreateWebpackConfigClient(createBatfishConfig()).then(
      (webpackConfig: any) => {
        expect(webpackConfig).toMatchSnapshot();
      }
    );
  });

  test('default production Webpack config', () => {
    return mockcreateWebpackConfigClient(
      createBatfishConfig({ production: true })
    ).then((webpackConfig: any) => {
      expect(webpackConfig).toMatchSnapshot();
    });
  });

  test('aliases react-dom/client to the project React DOM client entry', () => {
    return mockcreateWebpackConfigClient(createBatfishConfig()).then(
      (webpackConfig: any) => {
        expect(webpackConfig.resolve.alias['react-dom/client']).toMatch(
          /react-dom[\\/]client\.js$/
        );
      }
    );
  });

  test('vendor cache group matches node_modules modules', () => {
    return mockcreateWebpackConfigClient(createBatfishConfig()).then(
      (webpackConfig: any) => {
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
          vendorGroup.test.test(
            path.join(__dirname, '../../fixtures', 'app.js')
          )
        ).toBe(false);
      }
    );
  });

  test('adds React Fast Refresh to development server builds', () => {
    return mockcreateWebpackConfigClient(createBatfishConfig(), {
      devServer: true
    }).then((webpackConfig: any) => {
      expect(mockcreateWebpackConfigBase).toHaveBeenCalledWith(
        expect.anything(),
        {
          target: 'browser',
          devServer: true
        }
      );
      expect(
        webpackConfig.plugins.some(
          (plugin: any) =>
            plugin && plugin.constructor.name === 'ReactRefreshRspackPlugin'
        )
      ).toBe(true);
    });
  });

  test('enables the native watcher for development server builds only', async () => {
    const devConfig = await mockcreateWebpackConfigClient(
      createBatfishConfig(),
      {
        devServer: true
      }
    );
    expect(devConfig.experiments.nativeWatcher).toBe(true);

    const productionConfig = await mockcreateWebpackConfigClient(
      createBatfishConfig({ production: true }),
      { devServer: true }
    );
    expect(productionConfig.experiments).toBeUndefined();

    const normalConfig = await mockcreateWebpackConfigClient(
      createBatfishConfig()
    );
    expect(normalConfig.experiments).toBeUndefined();
  });

  test('does not add React Fast Refresh to production or Vue builds', async () => {
    const productionConfig = await mockcreateWebpackConfigClient(
      createBatfishConfig({ production: true }),
      { devServer: true }
    );
    expect(
      productionConfig.plugins.some(
        (plugin: any) =>
          plugin && plugin.constructor.name === 'ReactRefreshRspackPlugin'
      )
    ).toBe(false);

    mockcreateWebpackConfigBase.mockClear();
    const vueConfig = await mockcreateWebpackConfigClient(
      createBatfishConfig({ framework: 'vue' }),
      { devServer: true }
    );
    expect(
      vueConfig.plugins.some(
        (plugin: any) =>
          plugin && plugin.constructor.name === 'ReactRefreshRspackPlugin'
      )
    ).toBe(false);
  });

  test('with all Batfish config options that make a difference', () => {
    const batfishConfig = createBatfishConfig({
      promisePolyfill: false,
      vendor: ['pigman', 'revenge-of-pigman'],
      outDir: path.join(testRoot, 'fake/output/directory'),
      inlineJs: [
        { filename: path.join(testRoot, 'sea-creatures.js') },
        { filename: path.join(testRoot, 'land-creatures.js') }
      ],
      webpack: {
        clientTransform: (x: any) => {
          x.underwentClientTransform = true;
          return x;
        }
      }
    });
    return mockcreateWebpackConfigClient(batfishConfig).then(
      (webpackConfig: any) => {
        expect(webpackConfig).toMatchSnapshot();
      }
    );
  });
});
