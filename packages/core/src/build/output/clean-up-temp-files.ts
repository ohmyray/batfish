import type { BatfishConfig } from '@israyyo/batfish-types';

import path from 'path';
import { removePath } from '../../shared/fs/remove-path';

const cleanUpTempFiles = (batfishConfig: BatfishConfig) => {
  return removePath(
    [
      'assets.json',
      'static-render-pages.mjs',
      'static-render-pages.mjs.map',
      'static-render-pages.js',
      'static-render-pages.js.map'
    ],
    {
      cwd: path.join(
        batfishConfig.outputDirectory,
        batfishConfig.publicAssetsPath
      )
    }
  );
};

export default cleanUpTempFiles;
