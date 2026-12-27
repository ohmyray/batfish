'use strict';

import del from 'del';
import pTry from 'p-try';

function maybeClearOutputDirectory(batfishConfig: BatfishConfig) {
  return pTry(() => {
    if (!batfishConfig.clearOutputDirectory) return;
    return del(batfishConfig.outputDirectory, { force: true });
  });
}

export default maybeClearOutputDirectory;
