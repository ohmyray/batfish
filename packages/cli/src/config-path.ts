'use strict';

import fs from 'node:fs';
import path from 'node:path';

/** Configuration filenames checked in order when `--config` is omitted. */
export const DEFAULT_CONFIG_FILENAMES = [
  'batfish.config.js',
  'batfish.config.ts',
  'batfish.config.mts',
  'batfish.config.mjs',
  'batfish.config.cjs'
];

/**
 * Resolve an explicit configuration path, or discover the first default
 * configuration file in `cwd`.
 */
export function resolveConfigPath(
  explicitConfig: string | undefined,
  cwd: string = process.cwd()
): string {
  if (explicitConfig) {
    return path.isAbsolute(explicitConfig)
      ? explicitConfig
      : path.join(cwd, explicitConfig);
  }
  for (const filename of DEFAULT_CONFIG_FILENAMES) {
    const candidate = path.join(cwd, filename);
    if (fs.existsSync(candidate)) return candidate;
  }
  return path.join(cwd, DEFAULT_CONFIG_FILENAMES[0]);
}
