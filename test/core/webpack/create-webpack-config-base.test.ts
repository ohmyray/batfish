import { get } from 'lodash-es';
import path from 'path';
import createWebpackConfigBase from '../../../packages/core/src/webpack/config/create-webpack-config-base';
import createBabelConfig from '../../../packages/core/src/config/create-babel-config';
import writeContextModule from '../../../packages/core/src/build/pages/write-context-module';
import validateConfig from '../../../packages/core/src/config/validate-config';
import { asMock } from '../../test-util/mock';
import { normalizePath } from '../../../packages/core/src/shared/utils/normalize-path';
import { setConfigEnvFingerprint } from '../../../packages/core/src/config/env-fingerprint';
const testRoot = path.resolve(__dirname, '../..');
const mockcreateWebpackConfigBase = asMock(createWebpackConfigBase);
const mockcreateBabelConfig = asMock(createBabelConfig);
const mockwriteContextModule = asMock(writeContextModule);
const mockvalidateConfig = asMock(validateConfig);

vi.mock('../../../packages/core/src/build/pages/write-context-module', () => {
  return { default: vi.fn(() => Promise.resolve('fake/batfish-context.js')) };
});

vi.mock('../../../packages/core/src/config/create-babel-config', () => {
  return {
    default: vi.fn(() => ({
      presets: 'mock-babel-presets',
      plugins: 'mock-babe-plugins'
    }))
  };
});

// Mock mkdirp so validateConfig does not create a temporary directory.
vi.mock('mkdirp', () => ({ default: { sync: vi.fn() } }));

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

function snapshotConfig(webpackConfig: any): any {
  return {
    ...webpackConfig,
    cache: {
      ...webpackConfig.cache,
      version: '<cache-version>'
    }
  };
}

describe('createWebpackConfigBase', () => {
  afterEach(() => {
    mockcreateWebpackConfigBase._clearCache();
  });

  test('default Webpack config', () => {
    return mockcreateWebpackConfigBase(createBatfishConfig()).then(
      (webpackConfig: any) => {
        expect(snapshotConfig(webpackConfig)).toMatchSnapshot();
      }
    );
  });

  test('default production Webpack config', () => {
    return mockcreateWebpackConfigBase(
      createBatfishConfig({ production: true })
    ).then((webpackConfig: any) => {
      expect(snapshotConfig(webpackConfig)).toMatchSnapshot();
    });
  });

  test('uses separate persistent cache names for different targets', () => {
    const batfishConfig = createBatfishConfig({ production: true });
    return Promise.all([
      mockcreateWebpackConfigBase(batfishConfig, { target: 'browser' }),
      mockcreateWebpackConfigBase(batfishConfig, { target: 'node' })
    ]).then(([browserConfig, nodeConfig]) => {
      expect(browserConfig.cache.name).toBe('browser');
      expect(nodeConfig.cache.name).toBe('node');
    });
  });

  test('persists development builds with a mode-isolated cache', async () => {
    const devBatfishConfig = createBatfishConfig();
    const prodBatfishConfig = createBatfishConfig({ production: true });
    const devConfig = await mockcreateWebpackConfigBase(devBatfishConfig, {
      target: 'browser'
    });
    const prodConfig = await mockcreateWebpackConfigBase(prodBatfishConfig, {
      target: 'browser'
    });
    expect(devConfig.cache).toMatchObject({
      type: 'persistent',
      name: 'browser'
    });
    expect(devConfig.cache.version).not.toBe(prodConfig.cache.version);
    expect(devConfig.cache.version).toMatch(
      /-development-[0-9a-f]{64}-[0-9a-f]{64}$/
    );
    expect(prodConfig.cache.version).toMatch(
      /-production-[0-9a-f]{64}-[0-9a-f]{64}$/
    );
    expect(devConfig.cache.buildDependencies).toHaveLength(1);
    expect(devConfig.cache.storage).toEqual({
      type: 'filesystem',
      directory: path.join(devBatfishConfig.cacheDir, 'rspack')
    });
    expect(prodConfig.cache.storage).toEqual({
      type: 'filesystem',
      directory: path.join(prodBatfishConfig.cacheDir, 'rspack')
    });
    expect(devConfig.devtool).toBe('cheap-module-source-map');
    expect(devConfig.output.pathinfo).toBe(false);
  });

  test('invalidates the persistent cache when the config env fingerprint changes', async () => {
    const batfishConfig = createBatfishConfig({ production: true });
    setConfigEnvFingerprint(batfishConfig, 'env-fingerprint-1');
    const first = await mockcreateWebpackConfigBase(batfishConfig, {
      target: 'browser'
    });
    expect(first.cache.version).toContain('-env-fingerprint-1-');

    mockcreateWebpackConfigBase._clearCache();
    setConfigEnvFingerprint(batfishConfig, 'env-fingerprint-2');
    const second = await mockcreateWebpackConfigBase(batfishConfig, {
      target: 'browser'
    });
    expect(second.cache.version).not.toBe(first.cache.version);
    expect(second.cache.version).toContain('-env-fingerprint-2-');
  });

  test('uses Vue JSX Babel loader for JS/TS/JSX/TSX in Vue mode', async () => {
    const vueConfig = createBatfishConfig({ framework: 'vue' });
    const webpackConfig = await mockcreateWebpackConfigBase(vueConfig);
    const rules = webpackConfig.module.rules;

    const vueJsxRule = rules.find(
      (rule: any) =>
        rule.test instanceof RegExp &&
        rule.test.test('page.tsx') &&
        Array.isArray(rule.use)
    );
    expect(vueJsxRule.test.test('page.jsx')).toBe(true);
    expect(vueJsxRule.test.test('page.ts')).toBe(true);
    expect(vueJsxRule.test.test('page.js')).toBe(true);
    expect(vueJsxRule.use).toHaveLength(1);
    expect(vueJsxRule.use[0].loader).toBe('babel-loader');
    expect(vueJsxRule.use[0].options.presets).toBe('mock-babel-presets');
    expect(vueJsxRule.use[0].options.plugins).toBe('mock-babe-plugins');
    expect(
      rules.some(
        (rule: any) =>
          rule.test instanceof RegExp &&
          rule.test.test('page.tsx') &&
          Array.isArray(rule.use) &&
          rule.use.some((loader: any) => loader.loader === 'builtin:swc-loader')
      )
    ).toBe(false);
    expect(webpackConfig.resolve.extensions).toEqual([
      '.js',
      '.jsx',
      '.ts',
      '.tsx',
      '.vue',
      '.json'
    ]);
  });

  test('keeps React JSX transform for JSX/TSX when Vue islands are enabled', async () => {
    const webpackConfig = await mockcreateWebpackConfigBase(
      createBatfishConfig({
        vue: { islands: true },
        production: true
      })
    );
    const codeRule = webpackConfig.module.rules.find(
      (rule: any) =>
        rule.test instanceof RegExp &&
        rule.test.test('page.tsx') &&
        Array.isArray(rule.use) &&
        rule.use.some((loader: any) => loader.loader === 'builtin:swc-loader')
    );
    expect(codeRule.test.test('page.jsx')).toBe(true);
    const swcLoader = codeRule.use.find(
      (loader: any) => loader.loader === 'builtin:swc-loader'
    );
    expect(swcLoader.options.jsc.transform.react).toEqual({
      runtime: 'classic',
      development: false
    });
    expect(webpackConfig.resolve.extensions).toContain('.vue');
  });

  test('enables the React Refresh transform only for dev server builds', async () => {
    const batfishConfig = createBatfishConfig();
    const webpackConfig = await mockcreateWebpackConfigBase(batfishConfig, {
      target: 'browser',
      devServer: true
    });
    const [swcLoader] = getCodeRule(webpackConfig).use;
    expect(swcLoader.options.jsc.transform.react).toEqual({
      runtime: 'classic',
      development: true,
      refresh: true
    });
    const [markdownCodeLoader] = getMarkdownRule(webpackConfig).use;
    expect(markdownCodeLoader.options.jsc.transform.react).toEqual({
      runtime: 'classic',
      development: true
    });

    mockcreateWebpackConfigBase._clearCache();
    const productionConfig = await mockcreateWebpackConfigBase(
      createBatfishConfig({ production: true }),
      { target: 'browser', devServer: true }
    );
    const [productionSwcLoader] = getCodeRule(productionConfig).use;
    expect(
      productionSwcLoader.options.jsc.transform.react.refresh
    ).toBeUndefined();
  });

  test('adds react-refresh/babel to custom Babel dev server configs without touching Markdown', async () => {
    const batfishConfig = createBatfishConfig({
      babel: { plugins: [function babelPlugin() {}] }
    });
    const webpackConfig = await mockcreateWebpackConfigBase(batfishConfig, {
      target: 'browser',
      devServer: true
    });
    const [codeLoader] = getCodeRule(webpackConfig).use;
    expect(codeLoader.loader).toBe('babel-loader');
    expect(codeLoader.options.plugins).not.toBe('mock-babe-plugins');
    expect(
      codeLoader.options.plugins.some(
        (plugin: any) =>
          typeof plugin === 'string' &&
          normalizePath(plugin).includes('react-refresh')
      )
    ).toBe(true);
    const [markdownCodeLoader] = getMarkdownRule(webpackConfig).use;
    expect(markdownCodeLoader.loader).toBe('babel-loader');
    expect(markdownCodeLoader.options.plugins).toBe('mock-babe-plugins');
  });

  test('writes a context module and adds it to the config', () => {
    const batfishConfig = createBatfishConfig();
    return mockcreateWebpackConfigBase(batfishConfig).then(
      (webpackConfig: any) => {
        expect(mockwriteContextModule).toHaveBeenCalledTimes(1);
        expect(mockwriteContextModule).toHaveBeenCalledWith(batfishConfig);
        expect(
          get(webpackConfig, ['resolve', 'alias', 'batfish-internal/context'])
        ).toBe('fake/batfish-context.js');
      }
    );
  });

  function getMarkdownRule(webpackConfig: any) {
    return webpackConfig.module.rules.find(
      (rule: any) =>
        Array.isArray(rule.use) &&
        rule.use.some(
          (loader: any) => loader.loader === '@mapbox/jsxtreme-markdown-loader'
        )
    );
  }

  function getCodeRule(webpackConfig: any) {
    return webpackConfig.module.rules.find(
      (rule: any) => rule.resource && Array.isArray(rule.use)
    );
  }

  test('uses SWC to transpile Markdown output by default', () => {
    const batfishConfig = createBatfishConfig({ production: true });
    return mockcreateWebpackConfigBase(batfishConfig).then(
      (webpackConfig: any) => {
        const [codeLoader, markdownLoader] = getMarkdownRule(webpackConfig).use;
        expect(codeLoader.loader).toBe('builtin:swc-loader');
        expect(codeLoader.options.jsc.transform.react).toEqual({
          runtime: 'classic',
          development: false
        });
        expect(codeLoader.options.env.targets).toBe('> 5%, last 2 versions');
        expect(markdownLoader.options.precompile).toBe(false);
      }
    );
  });

  test('uses development React transform for Markdown in dev builds', () => {
    const batfishConfig = createBatfishConfig();
    return mockcreateWebpackConfigBase(batfishConfig).then(
      (webpackConfig: any) => {
        const [codeLoader] = getMarkdownRule(webpackConfig).use;
        expect(codeLoader.options.jsc.transform.react.development).toBe(true);
      }
    );
  });

  test('targets the current Node version for static Markdown builds', () => {
    const batfishConfig = createBatfishConfig({ production: true });
    return mockcreateWebpackConfigBase(batfishConfig, { target: 'node' }).then(
      (webpackConfig: any) => {
        const [codeLoader] = getMarkdownRule(webpackConfig).use;
        expect(codeLoader.loader).toBe('builtin:swc-loader');
        expect(codeLoader.options.env.targets).toBe(
          `node ${process.versions.node.split('.')[0]}`
        );
      }
    );
  });

  test('uses SWC and an md-tag fallback loader for JS/TS pages by default', () => {
    const batfishConfig = createBatfishConfig({ production: true });
    return mockcreateWebpackConfigBase(batfishConfig).then(
      (webpackConfig: any) => {
        const [swcLoader, mdTagLoader] = getCodeRule(webpackConfig).use;
        expect(swcLoader.loader).toBe('builtin:swc-loader');
        expect(swcLoader.options).toEqual({
          detectSyntax: 'auto',
          jsc: {
            transform: {
              react: { runtime: 'classic', development: false }
            }
          },
          env: { targets: '> 5%, last 2 versions' }
        });
        expect(mdTagLoader.loader).toContain('md-tag-fallback-loader.js');
        expect(mdTagLoader.options).toEqual({
          presets: 'mock-babel-presets',
          plugins: 'mock-babe-plugins'
        });
      }
    );
  });

  test('uses Babel to transpile pages when Babel is customized', async () => {
    const configs = [
      { babel: { plugins: [function babelPlugin() {}] } },
      { babel: { presets: [function babelPreset() {}] } },
      { babel: { presetEnv: { modules: false } } },
      { markdown: { precompile: true } },
      { markdown: { template: () => '' } },
      {
        markdown: {
          prependJs: ["import md from '@israyyo/batfish/modules/md';"]
        }
      }
    ];
    for (let i = 0; i < configs.length; i++) {
      mockcreateWebpackConfigBase._clearCache();
      const webpackConfig = await mockcreateWebpackConfigBase(
        createBatfishConfig(configs[i])
      );
      const [markdownCodeLoader] = getMarkdownRule(webpackConfig).use;
      expect(markdownCodeLoader.loader).toBe('babel-loader');
      const [codeLoader] = getCodeRule(webpackConfig).use;
      expect(codeLoader.loader).toBe(
        i < 3 ? 'babel-loader' : 'builtin:swc-loader'
      );
    }
  });

  test('changes Babel config for targeting node', () => {
    const batfishConfig = createBatfishConfig();
    return mockcreateWebpackConfigBase(batfishConfig, { target: 'node' }).then(
      () => {
        expect(mockcreateBabelConfig).toHaveBeenCalledWith(
          batfishConfig,
          {
            target: 'node'
          },
          expect.objectContaining({
            framework: 'react',
            isVueFramework: false,
            usesVueCompiler: false
          })
        );
      }
    );
  });

  test('with all Batfish config options that make a difference', () => {
    const batfishConfig = createBatfishConfig({
      markdown: {
        prependJs: [
          `const add = (x, y) => x + y;`,
          `import egg from 'chicken';`
        ],
        remarkPlugins: [
          function remarkPluginOne() {},
          function remarkPluginTwo() {}
        ]
      },
      babel: {
        presets: [function babelPresetOne() {}, function babelPresetTwo() {}],
        plugins: [function babelPluginOne() {}, function babelPluginTwo() {}],
        exclude: /node_modules\/nothing/,
        include: ['p-queue', { include: '/foo', exclude: '/foo/bar' }]
      },
      assetsInclude: ['txt', 'config'],
      base: '/site/base/path/',
      verbose: true,
      webpack: {
        loaders: [
          {
            test: /\.jpg$/,
            use: 'jpg-loader'
          },
          {
            test: /\.png$/,
            use: 'png-loader'
          }
        ]
      },
      appWrapper: path.join(__dirname, '../../fixtures/empty-component.js'),
      cacheDir: path.join(testRoot, 'fake/temporary/directory')
    });
    return mockcreateWebpackConfigBase(batfishConfig).then(
      (webpackConfig: any) => {
        expect(snapshotConfig(webpackConfig)).toMatchSnapshot();
      }
    );
  });
});
