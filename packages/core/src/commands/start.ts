'use strict';

import { createCommandEmitter } from '../cordis';

function start(rawConfig: any = {}, projectDirectory?: string) {
  return createCommandEmitter({
    command: 'start',
    rawConfig,
    projectDirectory
  });
}

export default start;
