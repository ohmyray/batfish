import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';
import { slash } from '../../shared/utils/normalize-path';

const HASHED_EXTENSIONS = new Set([
  '.js',
  '.cjs',
  '.mjs',
  '.ts',
  '.tsx',
  '.jsx',
  '.vue',
  '.json',
  '.ejs'
]);

function collectRuntimeFiles(directory: string, files: string[]): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      collectRuntimeFiles(entryPath, files);
      continue;
    }
    if (!entry.isFile()) continue;
    if (entry.name.endsWith('.d.ts') || entry.name.endsWith('.map')) continue;
    if (!HASHED_EXTENSIONS.has(path.extname(entry.name))) continue;
    files.push(entryPath);
  }
}

// Hash the runtime source files that shape Rspack configurations, loaders,
// templates, and the static renderer. The hash is part of the persistent cache
// version, so local changes invalidate the cache even when package.json's
// version has not been bumped.
export function computeDirectoryFingerprint(directories: string[]): string {
  const hash = crypto.createHash('sha256');
  const seen = new Set<string>();
  directories.forEach((directory) => {
    const resolvedDirectory = path.resolve(directory);
    const files: string[] = [];
    collectRuntimeFiles(resolvedDirectory, files);
    files.forEach((filePath) => {
      const resolved = path.resolve(filePath);
      if (seen.has(resolved)) return;
      seen.add(resolved);
      const relativePath = slash(path.relative(resolvedDirectory, resolved));
      hash.update(relativePath);
      hash.update('\0');
      try {
        hash.update(fs.readFileSync(resolved));
      } catch (error) {
        hash.update('missing');
      }
      hash.update('\0');
    });
  });
  return hash.digest('hex');
}

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

let cachedFingerprint: string | undefined;

export function getWebpackPersistentCacheFingerprint(): string {
  if (!cachedFingerprint) {
    const coreRuntimeDirectory = path.resolve(currentDirectory, '../..');
    const webpackRuntimeDirectory = path.dirname(
      webpackRuntimePaths.publicDirectory
    );
    cachedFingerprint = computeDirectoryFingerprint([
      coreRuntimeDirectory,
      webpackRuntimeDirectory
    ]);
  }
  return cachedFingerprint;
}
