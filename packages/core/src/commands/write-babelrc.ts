import { Context } from 'cordis';
import BatfishConfigService from '../cordis/services/config';
import BatfishFrameworkService from '../cordis/services/framework';
import BatfishBabelrcService from '../cordis/services/babelrc';
import type {
  BatfishConfigInput,
  BatfishOptions,
  BatfishWriteBabelrcOptions
} from '@israyyo/batfish-types';

/**
 * Write a `.babelrc` file from Batfish's Babel defaults and your Batfish
 * configuration.
 *
 * This is useful when another process, such as Vitest, also needs to compile
 * the source files you write for Batfish. `writeBabelrc` initializes its
 * Cordis services asynchronously, so await the returned promise.
 *
 * @param rawConfig - Batfish configuration input. Defaults to `{}`.
 * @param options - Output and target options merged with `projectDirectory`.
 * @param options.outDir - Directory that receives `.babelrc`. Defaults to the configuration directory.
 * @param options.projectDirectory - Absolute path to the project root used for config defaults.
 * @param options.target - Compilation target. Defaults to `'node'`.
 * @returns {Promise<string>} Resolves with the path of the written `.babelrc` file.
 * @example
 * ```ts
 * import batfish from '@israyyo/batfish';
 *
 * const babelrcPath = await batfish.writeBabelrc(
 *   { production: false },
 *   { outDir: process.cwd(), target: 'node' }
 * );
 * console.log(babelrcPath);
 * ```
 */
async function writeBabelrc(
  rawConfig: BatfishConfigInput = {},
  options: BatfishWriteBabelrcOptions &
    Pick<BatfishOptions, 'projectDirectory'> = {}
): Promise<string> {
  const ctx = new Context();
  try {
    await ctx.use(BatfishConfigService, {
      rawConfig: Object.assign({ production: false }, rawConfig),
      projectDirectory: options.projectDirectory,
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await ctx.use(BatfishFrameworkService);
    await ctx.use(BatfishBabelrcService);
    return ctx.batfishBabelrc.write(options);
  } finally {
    await ctx.fiber.dispose();
  }
}

export default writeBabelrc;
