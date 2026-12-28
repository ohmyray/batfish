'use strict';

import pTry from 'p-try';
import { removePath } from './remove';

function maybeClearOutputDirectory(batfishConfig: BatfishConfig) {
  return pTry(() => {
    if (!batfishConfig.clearOutputDirectory) return;
    return removePath(batfishConfig.outputDirectory);
  });
}

export default maybeClearOutputDirectory;
