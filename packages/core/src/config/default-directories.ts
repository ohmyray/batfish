import path from 'node:path';

export const DEFAULT_OUT_DIR_NAME = '_batfish_site';

/** Relative path segments for the default cache directory. */
export const DEFAULT_CACHE_DIR_SEGMENTS = [
  'node_modules',
  '.cache',
  'batfish'
] as const;

export function getDefaultOutDir(projectDirectory: string): string {
  return path.join(projectDirectory, DEFAULT_OUT_DIR_NAME);
}

export function getDefaultCacheDir(projectDirectory: string): string {
  return path.join(projectDirectory, ...DEFAULT_CACHE_DIR_SEGMENTS);
}
