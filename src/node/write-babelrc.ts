'use strict';

import { Context } from 'cordis';
import BatfishConfigService from './cordis/services/config';
import BatfishBabelrcService from './cordis/services/babelrc';

function writeBabelrc(rawConfig: any, options: BatfishOptions = {}) {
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
