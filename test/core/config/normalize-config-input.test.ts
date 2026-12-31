import { normalizeSiteConfigInput } from '../../../packages/core/src/config/normalize-config-input';

describe('normalizeSiteConfigInput', () => {
  test('maps legacy flat tool options into grouped config names', () => {
    const postcssPlugin = { postcssPlugin: 'test' };
    const clientTransform = (config: any) => config;
    const result = normalizeSiteConfigInput({
      siteBasePath: '/docs',
      webpackLoaders: [{ test: /\.txt$/ }],
      webpackPlugins: [{ name: 'plugin' }],
      webpackStaticIgnore: /ignored/,
      webpackStaticStubReactComponent: ['/components/app.js'],
      webpackConfigClientTransform: clientTransform,
      webpackConfigStaticTransform: clientTransform,
      webpackStats: true,
      babelPlugins: ['/babel/plugin.js'],
      babelPresets: ['/babel/preset.js'],
      babelPresetEnvOptions: { modules: false },
      babelExclude: /excluded/,
      babelInclude: ['included'],
      postcssPlugins: [postcssPlugin],
      jsxtremeMarkdownOptions: { precompile: true }
    });

    expect(result.errors).toEqual([]);
    expect(result.config).toEqual({
      siteBasePath: '/docs',
      webpack: {
        loaders: [{ test: /\.txt$/ }],
        plugins: [{ name: 'plugin' }],
        static: {
          ignore: /ignored/,
          stubComponents: ['/components/app.js']
        },
        clientTransform,
        staticTransform: clientTransform,
        stats: true
      },
      babel: {
        plugins: ['/babel/plugin.js'],
        presets: ['/babel/preset.js'],
        presetEnv: { modules: false },
        exclude: /excluded/,
        include: ['included']
      },
      postcss: {
        plugins: [postcssPlugin]
      },
      markdownOptions: { precompile: true }
    });
  });

  test('merges legacy keys with separate canonical leaves without mutating input', () => {
    const rawConfig = {
      webpack: {
        plugins: [{ name: 'canonical' }]
      },
      webpackLoaders: [{ test: /\.md$/ }]
    };
    const result = normalizeSiteConfigInput(rawConfig);

    expect(result.errors).toEqual([]);
    expect(result.config.webpack).toEqual({
      plugins: [{ name: 'canonical' }],
      loaders: [{ test: /\.md$/ }]
    });
    expect(rawConfig).toEqual({
      webpack: {
        plugins: [{ name: 'canonical' }]
      },
      webpackLoaders: [{ test: /\.md$/ }]
    });
  });

  test('reports conflicts when canonical and legacy keys set the same leaf', () => {
    const result = normalizeSiteConfigInput({
      babel: { plugins: ['/a.js'] },
      babelPlugins: ['/b.js'],
      webpackStats: true,
      webpack: { stats: false }
    });

    expect(result.errors).toEqual([
      'Configuration sets both "webpack.stats" and the legacy key "webpackStats". Keep only "webpack.stats".',
      'Configuration sets both "babel.plugins" and the legacy key "babelPlugins". Keep only "babel.plugins".'
    ]);
    expect(result.config.webpack?.stats).toBe(false);
    expect(result.config.babel?.plugins).toEqual(['/a.js']);
  });

  test('reports non-object parent groups and ignores undefined legacy keys', () => {
    const result = normalizeSiteConfigInput({
      webpack: 'not-an-object',
      webpackLoaders: [{ test: /\.txt$/ }],
      babelPlugins: undefined
    });

    expect(result.errors).toEqual([
      'Cannot apply legacy option "webpackLoaders" because "webpack" must be an object.'
    ]);
    expect(result.config.webpack).toBe('not-an-object');
    expect(result.config).not.toHaveProperty('babelPlugins');
  });
});
