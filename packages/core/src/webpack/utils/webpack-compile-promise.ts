import type { BatfishCompilerStats } from '@israyyo/batfish-types';
import BatfishRspackBridge from '../../cordis/services/rspack';

function webpackCompilePromise(
  webpackConfig: Record<string, any>
): Promise<BatfishCompilerStats> {
  return BatfishRspackBridge.compile(webpackConfig);
}

export default webpackCompilePromise;
