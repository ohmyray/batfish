import { BatfishCommand } from '@israyyo/batfish-types';
import type {
  BatfishCliFlags,
  BatfishConfigInput
} from '@israyyo/batfish-types';

/**
 * Apply explicit CLI flag overrides on top of the loaded Batfish config.
 *
 * Boolean flags use an `undefined` check so negative forms such as
 * `--no-strict-port` can turn off a config-file setting, and numeric zero is
 * preserved so `--port 0` can request an OS-assigned port.
 */
export function applyCliFlagOverrides(
  config: BatfishConfigInput,
  flags: BatfishCliFlags,
  command: string | undefined
): void {
  if (flags.production) {
    config.production = flags.production;
  } else if (command === BatfishCommand.Build) {
    config.production = true;
  }
  if (flags.debug) {
    config.production = !flags.debug;
  }
  if (typeof flags.port === 'number' && Number.isFinite(flags.port)) {
    config.port = flags.port;
  }
  if (flags.strictPort !== undefined) {
    config.strictPort = flags.strictPort;
  }
  if (command === BatfishCommand.Start && flags.host !== undefined) {
    config.host = flags.host === '' ? '0.0.0.0' : flags.host;
  }
  if (flags.verbose) {
    config.verbose = flags.verbose;
  }
  if (flags.stats) {
    config.webpack = Object.assign({}, config.webpack, { stats: true });
  }
  if (command === BatfishCommand.Start && flags.include) {
    const pages =
      config.pages && typeof config.pages === 'object' ? config.pages : {};
    config.pages = Object.assign({}, pages, {
      include: ([] as string[]).concat(flags.include)
    });
  }
  if (flags.clear === false) {
    config.emptyOutDir = false;
  }
  if (command === BatfishCommand.Start && flags.browsers !== undefined) {
    config.devBrowsers =
      flags.browsers === false || flags.browsers === 'false'
        ? false
        : flags.browsers;
  }
}
