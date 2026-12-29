'use strict';

import { createCommandEmitter } from '../cordis';

function serveStatic(rawConfig: any = {}, projectDirectory?: string) {
  return createCommandEmitter({
    command: 'serve-static',
    rawConfig,
    projectDirectory
  });
}

export default serveStatic;
