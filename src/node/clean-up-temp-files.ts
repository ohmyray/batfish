'use strict';

import path from 'path';
import del from 'del';

const cleanUpTempFiles = (batfishConfig: BatfishConfig) => {
  return del(
    ['assets.json', 'static-render-pages.js', 'static-render-pages.js.map'],
    {
      force: true,
      cwd: path.join(
        batfishConfig.outputDirectory,
        batfishConfig.publicAssetsPath
      )
    }
  );
};

export default cleanUpTempFiles;
