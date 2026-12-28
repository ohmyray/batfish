'use strict';

import { Context, Service } from 'cordis';
import maybeClearOutputDirectory from '../../maybe-clear-output-directory';
import cleanUpTempFiles from '../../clean-up-temp-files';

export default class BatfishWorkspace extends Service {
  constructor(ctx: Context) {
    super(ctx, 'batfishWorkspace');
  }

  clearOutput(config: BatfishConfig): Promise<void> {
    return maybeClearOutputDirectory(config);
  }

  cleanUpTempFiles(config: BatfishConfig): Promise<void> {
    return cleanUpTempFiles(config);
  }
}
