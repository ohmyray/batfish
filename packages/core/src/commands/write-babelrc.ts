'use strict';

import { Context } from 'cordis';
import BatfishConfigService from '../cordis/services/config';
import BatfishBabelrcService from '../cordis/services/babelrc';
import type {
  BatfishConfigInput,
  BatfishOptions,
  BatfishWriteBabelrcOptions
} from '@israyyo/batfish-types';

async function writeBabelrc(
  rawConfig: BatfishConfigInput = {},
  options: BatfishWriteBabelrcOptions &
    Pick<BatfishOptions, 'projectDirectory'> = {}
): Promise<string> {
  const ctx = new Context();
  try {
    await ctx.plugin(BatfishConfigService, {
      rawConfig: Object.assign({ production: false }, rawConfig),
      projectDirectory: options.projectDirectory,
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await ctx.plugin(BatfishBabelrcService);
    return ctx.batfishBabelrc.write(options);
  } finally {
    await ctx.fiber.dispose();
  }
}

export default writeBabelrc;
