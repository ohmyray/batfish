// @ts-nocheck
'use strict';

import { get } from 'lodash-es';
import path from 'path';
import createWebpackConfigBase from '../src/node/create-webpack-config-base';
import createBabelConfig from '../src/node/create-babel-config';
import writeContextModule from '../src/node/write-context-module';
import validateConfig from '../src/node/validate-config';

vi.mock('../src/node/write-context-module', () => {
  return { default: vi.fn(() => Promise.resolve('fake/batfish-context.js')) };
});

vi.mock('../src/node/create-babel-config', () => {
  return {
    default: vi.fn(() => ({
      presets: 'mock-babel-presets',
      plugins: 'mock-babe-plugins'
    }))
  };
});

// Mock mkdirp so validateConfig does not create a temporary directory.
vi.mock('mkdirp', () => ({ default: { sync: vi.fn() } }));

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

describe('createWebpackConfigBase', () => {
  afterEach(() => {
    createWebpackConfigBase._clearCache();
  });

  test('default Webpack config', () => {
    return createWebpackConfigBase(createBatfishConfig()).then(
      (webpackConfig) => {
        expect(webpackConfig).toMatchSnapshot();
      }
    );
  });

  test('default production Webpack config', () => {
    return createWebpackConfigBase(
      createBatfishConfig({ production: true })
    ).then((webpackConfig) => {
      expect(webpackConfig).toMatchSnapshot();
    });
  });

  test('uses separate persistent cache names for different targets', () => {
    const batfishConfig = createBatfishConfig({ production: true });
    return Promise.all([
      createWebpackConfigBase(batfishConfig, { target: 'browser' }),
      createWebpackConfigBase(batfishConfig, { target: 'node' })
    ]).then(([browserConfig, nodeConfig]) => {
      expect(browserConfig.cache.name).toBe('browser');
      expect(nodeConfig.cache.name).toBe('node');
    });
  });

  test('writes a context module and adds it to the config', () => {
    const batfishConfig = createBatfishConfig();
    return createWebpackConfigBase(batfishConfig).then((webpackConfig) => {
      expect(writeContextModule).toHaveBeenCalledTimes(1);
      expect(writeContextModule).toHaveBeenCalledWith(batfishConfig);
      expect(
        get(webpackConfig, ['resolve', 'alias', 'batfish-internal/context'])
      ).toBe('fake/batfish-context.js');
    });
  });

  function getMarkdownRule(webpackConfig) {
    return webpackConfig.module.rules.find(
      (rule) =>
        Array.isArray(rule.use) &&
        rule.use.some(
          (loader) => loader.loader === '@mapbox/jsxtreme-markdown-loader'
        )
    );
  }

  function getCodeRule(webpackConfig) {
    return webpackConfig.module.rules.find(
      (rule) => rule.resource && Array.isArray(rule.use)
    );
  }

  test('uses SWC to transpile Markdown output by default', () => {
    const batfishConfig = createBatfishConfig({ production: true });
    return createWebpackConfigBase(batfishConfig).then((webpackConfig) => {
      const [codeLoader, markdownLoader] = getMarkdownRule(webpackConfig).use;
      expect(codeLoader.loader).toBe('builtin:swc-loader');
      expect(codeLoader.options.jsc.transform.react).toEqual({
        runtime: 'classic',
        development: false
      });
      expect(codeLoader.options.env.targets).toBe('> 5%, last 2 versions');
      expect(markdownLoader.options.precompile).toBe(false);
    });
  });

  test('uses development React transform for Markdown in dev builds', () => {
    const batfishConfig = createBatfishConfig();
    return createWebpackConfigBase(batfishConfig).then((webpackConfig) => {
      const [codeLoader] = getMarkdownRule(webpackConfig).use;
      expect(codeLoader.options.jsc.transform.react.development).toBe(true);
    });
  });

  test('targets the current Node version for static Markdown builds', () => {
    const batfishConfig = createBatfishConfig({ production: true });
    return createWebpackConfigBase(batfishConfig, { target: 'node' }).then(
      (webpackConfig) => {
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
    return createWebpackConfigBase(batfishConfig).then((webpackConfig) => {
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
    });
  });

  test('uses Babel to transpile pages when Babel is customized', async () => {
    const configs = [
      { babelPlugins: [function babelPlugin() {}] },
      { babelPresets: [function babelPreset() {}] },
      { babelPresetEnvOptions: { modules: false } },
      { jsxtremeMarkdownOptions: { precompile: true } },
      { jsxtremeMarkdownOptions: { template: () => '' } },
      {
        jsxtremeMarkdownOptions: {
          prependJs: ["import md from '@israyyo/batfish/modules/md';"]
        }
      }
    ];
    for (let i = 0; i < configs.length; i++) {
      createWebpackConfigBase._clearCache();
      const webpackConfig = await createWebpackConfigBase(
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
    return createWebpackConfigBase(batfishConfig, { target: 'node' }).then(
      () => {
        expect(createBabelConfig).toHaveBeenCalledWith(batfishConfig, {
          target: 'node'
        });
      }
    );
  });

  test('with all Batfish config options that make a difference', () => {
    const batfishConfig = createBatfishConfig({
      jsxtremeMarkdownOptions: {
        prependJs: [
          `const add = (x, y) => x + y;`,
          `import egg from 'chicken';`
        ],
        remarkPlugins: [
          function remarkPluginOne() {},
          function remarkPluginTwo() {}
        ]
      },
      babelPresets: [
        function babelPresetOne() {},
        function babelPresetTwo() {}
      ],
      babelPlugins: [
        function babelPluginOne() {},
        function babelPluginTwo() {}
      ],
      fileLoaderExtensions: ['txt', 'config'],
      siteBasePath: '/site/base/path/',
      verbose: true,
      babelExclude: /node_modules\/nothing/,
      babelInclude: ['p-queue', { include: '/foo', exclude: '/foo/bar' }],
      webpackLoaders: [
        {
          test: /\.jpg$/,
          use: 'jpg-loader'
        },
        {
          test: /\.png$/,
          use: 'png-loader'
        }
      ],
      applicationWrapperPath: path.join(
        __dirname,
        './fixtures/empty-component.js'
      ),
      temporaryDirectory: path.join(__dirname, './fake/temporary/directory')
    });
    return createWebpackConfigBase(batfishConfig).then((webpackConfig) => {
      expect(webpackConfig).toMatchSnapshot();
    });
  });
});
