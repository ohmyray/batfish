'use strict';

import { Context } from 'cordis';
import BatfishConfigService from '../cordis/services/config';
import BatfishBabelrcService from '../cordis/services/babelrc';
import type {
  BatfishConfigInput,
  BatfishOptions,
  BatfishWriteBabelrcOptions
} from '@israyyo/batfish-types';

function writeBabelrc(
  rawConfig: BatfishConfigInput = {},
  options: BatfishWriteBabelrcOptions &
    Pick<BatfishOptions, 'projectDirectory'> = {}
) {
  const ctx = new Context();
  new BatfishConfigService(ctx, {
    rawConfig: Object.assign({ production: false }, rawConfig),
    projectDirectory: options.projectDirectory,
    validationOptions: { prepareTemporaryDirectory: false }
  });
  new BatfishBabelrcService(ctx);
  try {
    return ctx.batfishBabelrc.write(options);
  } finally {
    void ctx.fiber.dispose();
  }
}

export default writeBabelrc;
