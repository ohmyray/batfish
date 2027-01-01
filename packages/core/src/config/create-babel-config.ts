import { createRequire } from 'node:module';
import type {
  BatfishConfig,
  BatfishFrameworkContract,
  BatfishOptions
} from '@israyyo/batfish-types';

import constants from '../shared/constants';
import getEnvBrowserslist from './get-env-browserslist';
import { cloneDeep } from '../shared/utils/helpers';
import { createFrameworkCompiler } from './framework-compiler';

const require = createRequire(import.meta.url);

function createBabelConfig(
  batfishConfig: BatfishConfig,
  options: BatfishOptions = {},
  frameworkCompiler?: BatfishFrameworkContract
) {
  const target = options.target || constants.TARGET_BROWSER;
  const framework = frameworkCompiler || createFrameworkCompiler(batfishConfig);

  let presetEnvOptions;

  if (target === constants.TARGET_NODE) {
    presetEnvOptions = {
      useBuiltIns: 'entry',
      corejs: 3,
      targets: { node: 'current' },
      modules: false
    };
  } else {
    const envBrowserslist = getEnvBrowserslist(
      batfishConfig.browsers,
      batfishConfig.devBrowsers,
      batfishConfig.production
    );
    presetEnvOptions = cloneDeep(batfishConfig.babel.presetEnv || {});
    if (presetEnvOptions.useBuiltIns === undefined) {
      presetEnvOptions.useBuiltIns = 'entry';
      presetEnvOptions.corejs = 3;
    }
    presetEnvOptions.modules = false;
    if (
      presetEnvOptions.targets === null ||
      presetEnvOptions.targets === undefined ||
      presetEnvOptions.targets.browsers === undefined
    ) {
      if (
        presetEnvOptions.targets === null ||
        typeof presetEnvOptions.targets !== 'object'
      ) {
        presetEnvOptions.targets = {};
      }
      presetEnvOptions.targets.browsers = envBrowserslist;
    }
  }

  const isVueFramework = framework.isVueFramework;
  const presets = [
    [require.resolve('@babel/preset-env'), presetEnvOptions],
    ...(isVueFramework ? [] : [framework.resolveReactBabelPreset()]),
    isVueFramework
      ? [
          require.resolve('@babel/preset-typescript'),
          { allExtensions: true, isTSX: true }
        ]
      : require.resolve('@babel/preset-typescript')
  ].concat(batfishConfig.babel.presets);

  const plugins: any[] = [];
  if (isVueFramework) {
    // JSX and TSX in Vue framework mode compile to Vue VNodes and must not go
    // through the React JSX transform or React-only plugins.
    plugins.push(framework.resolveVueBabelJsxPlugin());
  } else {
    plugins.push([
      framework.resolveJsxtremeBabelPlugin(),
      {
        packageName: '@israyyo/batfish/modules/md',
        remarkPlugins: batfishConfig.markdown.remarkPlugins,
        rehypePlugins: batfishConfig.markdown.rehypePlugins
      }
    ]);
  }
  plugins.push(...(batfishConfig.babel.plugins as any[]));

  if (!isVueFramework) {
    if (batfishConfig.production) {
      plugins.push(framework.resolveReactPropTypesPlugin());
    } else {
      plugins.push(framework.resolveReactJsxSourcePlugin());
      plugins.push(framework.resolveReactJsxSelfPlugin());
    }
  }

  return { presets, plugins };
}

export default createBabelConfig;
