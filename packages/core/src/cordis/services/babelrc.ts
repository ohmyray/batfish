'use strict';

import fs from 'fs';
import path from 'path';
import mkdirp from 'mkdirp';
import { Context, Service } from 'cordis';
import createBabelConfig from '../../config/create-babel-config';
import { BatfishTarget } from '@israyyo/batfish-types';
import type { BatfishWriteBabelrcOptions } from '@israyyo/batfish-types';
import errorTypes from '../../shared/error-types';

export default class BatfishBabelrc extends Service {
  static inject = ['batfishConfig'];
  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishBabelrc');
    this.serviceContext = ctx;
  }

  write(options: BatfishWriteBabelrcOptions = {}): string {
    const batfishConfig = this.serviceContext.batfishConfig.config;
    const target = options.target || BatfishTarget.Node;
    const outputDirectory =
      options.outputDirectory || options.projectDirectory || process.cwd();
    const filepath = path.join(outputDirectory, '.babelrc');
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
}
