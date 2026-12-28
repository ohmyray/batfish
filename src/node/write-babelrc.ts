'use strict';

import fs from 'fs';
import path from 'path';
import mkdirp from 'mkdirp';
import validateConfig from './validate-config';
import createBabelConfig from './create-babel-config';
import constants from './constants';
import errorTypes from './error-types';

function writeBabelrc(rawConfig: any, options: BatfishOptions = {}) {
  const target = options.target || constants.TARGET_NODE;
  const outputDirectory =
    options.outputDirectory || options.projectDirectory || process.cwd();
  const filepath = path.join(outputDirectory, '.babelrc');
  const batfishConfig = validateConfig(
    Object.assign({ production: false }, rawConfig),
    options.projectDirectory,
    { prepareTemporaryDirectory: false }
  );
  const rawBabelConfig = createBabelConfig(batfishConfig, { target });

  if (
    !batfishConfig.babelPlugins.every((x: any) => typeof x === 'string') ||
    !batfishConfig.babelPresets.every((x: any) => typeof x === 'string')
  ) {
    throw new errorTypes.ConfigFatalError(
      'To write a .babelrc file you must use absolute paths for the babelPlugins and babelPresets in your Batfish config'
    );
  }

  const relativizeBabelSetting = (p: any) => {
    if (!Array.isArray(p)) {
      return `./${path.relative(outputDirectory, p)}`;
    }
    return [`./${path.relative(outputDirectory, p[0])}`, p[1]];
  };

  const relativizedBabelConfig = {
    presets: rawBabelConfig.presets.map(relativizeBabelSetting),
    plugins: rawBabelConfig.plugins.map(relativizeBabelSetting)
  };

  mkdirp.sync(outputDirectory);
  fs.writeFileSync(filepath, JSON.stringify(relativizedBabelConfig, null, 2));
  return filepath;
}

export default writeBabelrc;
