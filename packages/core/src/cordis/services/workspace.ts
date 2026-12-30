import { Context, Service } from 'cordis';
import maybeClearOutputDirectory from '../../build/output/maybe-clear-output-directory';
import cleanUpTempFiles from '../../build/output/clean-up-temp-files';
import type { BatfishConfig } from '@israyyo/batfish-types';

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
