import type { BatfishConfig } from '@israyyo/batfish-types';

import pTry from 'p-try';
import { removePath } from '../../shared/fs/remove-path';

function maybeClearOutputDirectory(batfishConfig: BatfishConfig) {
  return pTry(() => {
    if (!batfishConfig.emptyOutDir) return;
    return removePath(batfishConfig.outDir);
  });
}

export default maybeClearOutputDirectory;
