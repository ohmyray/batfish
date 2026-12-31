import getPostcssPlugins from '../../../packages/core/src/config/postcss/get-postcss-plugins';

describe('getPostcssPlugins', () => {
  const config: any = {
    production: true,
    siteBasePath: '/',
    publicAssetsPath: 'assets',
    postcss: { plugins: [] }
  };

  test('includes the CSSO minifier by default for page-specific CSS', () => {
    const plugins = getPostcssPlugins(config);
    expect(
      plugins.some((plugin) => plugin.postcssPlugin === 'postcss-csso')
    ).toBe(true);
  });

  test('can omit the PostCSS minifier when Lightning CSS handles it', () => {
    const plugins = getPostcssPlugins(config, { minify: false });
    expect(
      plugins.some((plugin) => plugin.postcssPlugin === 'postcss-csso')
    ).toBe(false);
  });
});
