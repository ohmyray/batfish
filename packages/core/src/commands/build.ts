'use strict';

import { createCommandEmitter } from '../cordis';

function build(rawConfig: any = {}, projectDirectory?: string) {
  return createCommandEmitter({
    command: 'build',
    rawConfig,
    projectDirectory
  });
}

export default build;
