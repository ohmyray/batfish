import type {
  BatfishCommandEmitter,
  BatfishConfigInput
} from '@israyyo/batfish-types';
import { createCommandEmitter } from '../cordis/index';

/**
 * Start a Batfish development server with live reload.
 *
 * Returns a legacy `EventEmitter` that emits `notification` events with
 * human-readable log messages and `error` events when startup fails. The
 * returned emitter is also linked to the backing Cordis application through
 * `app`, `ctx` (an alias for `app.ctx`), and `dispose()` (an alias for
 * `app.dispose()`).
 *
 * @param rawConfig - Batfish configuration input. Defaults to `{}`.
 * @param projectDirectory - Absolute path to the project root. Defaults to `process.cwd()`.
 * @returns {BatfishCommandEmitter} A command emitter linked to the backing Cordis application.
 * @example
 * ```ts
 * import batfish from '@israyyo/batfish';
 *
 * const server = batfish.start({ port: 3000 });
 * server.on('notification', (message) => console.log(message));
 * server.on('error', (error) => console.error(error));
 * ```
 */
function start(
  rawConfig: BatfishConfigInput = {},
  projectDirectory?: string
): BatfishCommandEmitter {
  return createCommandEmitter({
    command: 'start',
    rawConfig,
    projectDirectory
  });
}

export default start;
