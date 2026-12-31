import type {
  BatfishCompilerStats,
  BatfishConfig,
  BatfishPerformanceContract,
  BatfishStylesheetsContract,
  BatfishWebpackContract
} from '@israyyo/batfish-types';

export interface BatfishStaticBundleCompileInput {
  compileConfig: BatfishConfig;
  webpack: BatfishWebpackContract;
  performance: BatfishPerformanceContract;
}

/**
 * Compile the static render bundle and record the `compile-static`
 * performance stage around configuration creation and compilation.
 */
export function compileStaticBundle(
  input: BatfishStaticBundleCompileInput
): Promise<BatfishCompilerStats> {
  const { compileConfig, webpack, performance } = input;
  return performance.measureStage('compile-static', async () => {
    const config = await webpack.createStaticConfig(compileConfig);
    return webpack.compile(config);
  });
}

export interface BatfishStylesheetCompileInput {
  config: BatfishConfig;
  assetsDirectory: string;
  stylesheets: BatfishStylesheetsContract;
  performance: BatfishPerformanceContract;
}

/**
 * Compile stylesheets into the assets directory and record the `css-compile`
 * performance stage.
 */
export function compileStylesheets(
  input: BatfishStylesheetCompileInput
): Promise<string | undefined> {
  const { config, assetsDirectory, stylesheets, performance } = input;
  return performance.measureStage('css-compile', () =>
    stylesheets.compile(config, assetsDirectory)
  );
}
