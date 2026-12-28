'use strict';

import path from 'path';
import { removePath } from './remove';

const cleanUpTempFiles = (batfishConfig: BatfishConfig) => {
  return removePath(
    ['assets.json', 'static-render-pages.js', 'static-render-pages.js.map'],
    {
      cwd: path.join(
        batfishConfig.outputDirectory,
        batfishConfig.publicAssetsPath
      )
    }
  );
};

export default cleanUpTempFiles;
