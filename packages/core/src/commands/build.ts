import type {
  BatfishCommandEmitter,
  BatfishConfigInput
} from '@israyyo/batfish-types';
import { createCommandEmitter } from '../cordis/index';

/**
 * Build the production static site.
 *
 * Returns a legacy `EventEmitter` that emits `done` when the build finishes,
 * `notification` events with human-readable log messages, and `error` events
 * when compilation fails. Like `start()`, the emitter exposes `app`, `ctx`,
 * and `dispose()` for the backing Cordis application.
 *
 * @param rawConfig - Batfish configuration input. Defaults to `{}`.
 * @param projectDirectory - Absolute path to the project root. Defaults to `process.cwd()`.
 * @returns {BatfishCommandEmitter} A command emitter linked to the backing Cordis application.
 * @example
 * ```ts
 * import batfish from '@israyyo/batfish';
 *
 * const build = batfish.build({ production: true });
 * build.on('done', () => console.log('Site built'));
 * build.on('error', (error) => console.error(error));
 * ```
 */
function build(
  rawConfig: BatfishConfigInput = {},
  projectDirectory?: string
): BatfishCommandEmitter {
  return createCommandEmitter({
    command: 'build',
    rawConfig,
    projectDirectory
  });
}

export default build;
