import path from 'path';
import createWebpackConfigStatic from '../../../packages/core/src/webpack/config/create-webpack-config-static';
import createWebpackConfigBase from '../../../packages/core/src/webpack/config/create-webpack-config-base';
import validateConfig from '../../../packages/core/src/config/validate-config';
import projectRootSerializer from '../../test-util/project-root-serializer';

vi.mock(
  '../../../packages/core/src/webpack/config/create-webpack-config-base',
  () => {
    return {
      default: vi.fn(() => Promise.resolve({ createdWebpackConfigBase: true }))
    };
  }
);

// Mock mkdirp so validateConfig does not create a temporary directory.
vi.mock('mkdirp', () => ({ default: { sync: vi.fn() } }));

expect.addSnapshotSerializer(projectRootSerializer);

const testRoot = path.resolve(__dirname, '../..');
function createBatfishConfig(options?: Record<string, any>) {
  return validateConfig(
    Object.assign(
      {
        pagesDirectory: path.join(testRoot, 'fixtures/get-pages-data')
      },
      options
    )
  );
}

describe('createWebpackConfigStatic', () => {
  test('creates a base config', () => {
    const batfishConfig = createBatfishConfig();
    return createWebpackConfigStatic(batfishConfig).then((webpackConfig) => {
      expect(createWebpackConfigBase).toHaveBeenCalledTimes(1);
      expect(createWebpackConfigBase).toHaveBeenCalledWith(batfishConfig, {
        target: 'node'
      });
      expect(webpackConfig.createdWebpackConfigBase).toBe(true);
    });
  });

  test('default Webpack config', () => {
    return createWebpackConfigStatic(createBatfishConfig()).then(
      (webpackConfig) => {
        expect(webpackConfig).toMatchSnapshot();
      }
    );
  });

  test('with all Batfish config options that make a difference', () => {
    const batfishConfig = createBatfishConfig({
      webpackStaticIgnore: /stuff\/to\/ignore/,
      webpackStaticStubReactComponent: [
        '/path/to/component/a',
        '/path/to/component/b'
      ],
      webpackConfigStaticTransform: (x: any) => {
        x.underwentStaticTransform = true;
        return x;
      },
      webpackPlugins: [{ mockPlugin: true }]
    });
    return createWebpackConfigStatic(batfishConfig).then((webpackConfig) => {
      expect(webpackConfig).toMatchSnapshot();
    });
  });
});
