import { createRequire } from 'node:module';
import type { BatfishConfig, BatfishOptions } from '@israyyo/batfish-types';

import constants from '../shared/constants';
import getEnvBrowserslist from './get-env-browserslist';
import { cloneDeep } from '../shared/utils/helpers';

const require = createRequire(import.meta.url);

function createBabelConfig(
  batfishConfig: BatfishConfig,
  options: BatfishOptions = {}
) {
  const target = options.target || constants.TARGET_BROWSER;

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
      batfishConfig.browserslist,
      batfishConfig.devBrowserslist,
      batfishConfig.production
    );
    presetEnvOptions = cloneDeep(batfishConfig.babelPresetEnvOptions || {});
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

  const presets = [
    [require.resolve('@babel/preset-env'), presetEnvOptions],
    require.resolve('@babel/preset-react'),
    require.resolve('@babel/preset-typescript')
  ].concat(batfishConfig.babelPresets);

  const plugins: any[] = [
    [
      require.resolve('@mapbox/babel-plugin-transform-jsxtreme-markdown'),
      {
        packageName: '@israyyo/batfish/modules/md',
        remarkPlugins: batfishConfig.jsxtremeMarkdownOptions.remarkPlugins,
        rehypePlugins: batfishConfig.jsxtremeMarkdownOptions.rehypePlugins
      }
    ]
  ].concat(batfishConfig.babelPlugins as any[]);

  if (batfishConfig.production) {
    plugins.push('babel-plugin-transform-react-remove-prop-types');
  } else {
    plugins.push(require.resolve('@babel/plugin-transform-react-jsx-source'));
    plugins.push(require.resolve('@babel/plugin-transform-react-jsx-self'));
  }

  return { presets, plugins };
}

export default createBabelConfig;
