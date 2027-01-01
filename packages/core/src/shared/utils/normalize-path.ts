import path from 'node:path';

const WINDOWS_SEPARATOR_PATTERN = /\\/g;

/**
 * Convert Windows path separators to POSIX slashes without changing segments.
 * Matches the `slash` helper used by Vite and Rollup plugins, and the path
 * normalization convention used by Rspack for generated module and asset paths.
 */
export function slash(value: string): string {
  return value.replace(WINDOWS_SEPARATOR_PATTERN, '/');
}

/**
 * Normalize a filesystem path to a stable POSIX form for module ids,
 * generated imports, cache keys, URLs, and test assertions across platforms.
 * Preserves Windows drive prefixes (`C:/...`) and UNC prefixes (`//server/...`).
 */
export function normalizePath(value: string): string {
  const slashed = slash(value);
  const prefix = slashed.startsWith('//') ? '//' : '';
  return prefix + path.posix.normalize(prefix ? slashed.slice(2) : slashed);
}
