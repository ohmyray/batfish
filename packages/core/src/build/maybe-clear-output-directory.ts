'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import pTry from 'p-try';
import { removePath } from '../shared/remove-path';

function maybeClearOutputDirectory(batfishConfig: BatfishConfig) {
  return pTry(() => {
    if (!batfishConfig.clearOutputDirectory) return;
    return removePath(batfishConfig.outputDirectory);
  });
}

export default maybeClearOutputDirectory;
