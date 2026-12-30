import type {
  BatfishCommandEmitter,
  BatfishConfigInput
} from '@israyyo/batfish-types';
import { createCommandEmitter } from '../cordis/index';

/**
 * Serve a previously built static site.
 *
 * Returns a legacy `EventEmitter` that emits `notification` events with log
 * messages and `error` events when the server cannot start. Like `start()`,
 * the emitter exposes `app`, `ctx`, and `dispose()` for the backing Cordis
 * application.
 *
 * @param rawConfig - Batfish configuration input. Defaults to `{}`.
 * @param projectDirectory - Absolute path to the project root. Defaults to `process.cwd()`.
 * @returns {BatfishCommandEmitter} A command emitter linked to the backing Cordis application.
 * @example
 * ```ts
 * import batfish from '@israyyo/batfish';
 *
 * const server = batfish.serveStatic({ port: 3000 });
 * server.on('notification', (message) => console.log(message));
 * ```
 */
function serveStatic(
  rawConfig: BatfishConfigInput = {},
  projectDirectory?: string
): BatfishCommandEmitter {
  return createCommandEmitter({
    command: 'serve-static',
    rawConfig,
    projectDirectory
  });
}

export default serveStatic;
