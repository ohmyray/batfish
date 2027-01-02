import type { BatfishConfig } from '@israyyo/batfish-types';
import { readEnvFiles } from '../env-files';
import { hashStable } from '../shared/utils/stable-hash';

const configEnvFingerprints = new WeakMap<object, string>();

/**
 * Env mode used by the CLI for a command. `start` reads development env files;
 * all other commands read production env files.
 */
export function getEnvModeForCommand(command?: string): string {
  return command === 'start' ? 'development' : 'production';
}

/**
 * Hash the effective values of the project's env files for a build. Only keys
 * provided by env files (or overriding those keys in the process environment)
 * participate, so unrelated process variables never invalidate persistent
 * caches. External variables that are absent from env files are intentionally
 * excluded to keep caches stable across shells and CI environments.
 */
export function computeEnvFingerprint(
  projectDirectory: string,
  mode = 'development',
  env: NodeJS.ProcessEnv = process.env
): string {
  let fileEnv: Record<string, string>;
  try {
    fileEnv = readEnvFiles(projectDirectory, mode);
  } catch (error) {
    return hashStable({
      version: 1,
      mode,
      unreadable: true
    });
  }
  const effective: Record<string, string> = {};
  for (const key of Object.keys(fileEnv).sort()) {
    const value = env[key] !== undefined ? env[key] : fileEnv[key];
    if (value !== undefined) {
      effective[key] = value;
    }
  }
  return hashStable({
    version: 1,
    mode,
    values: effective
  });
}

/** Attach a precomputed env fingerprint to a resolved config object. */
export function setConfigEnvFingerprint<T extends object>(
  config: T,
  fingerprint: string
): T {
  configEnvFingerprints.set(config, fingerprint);
  return config;
}

/** Read the env fingerprint attached to a resolved config object. */
export function getConfigEnvFingerprint(config: BatfishConfig): string {
  if (!config || typeof config !== 'object') return '';
  return configEnvFingerprints.get(config) || '';
}
