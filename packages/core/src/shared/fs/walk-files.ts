import fs from 'fs';
import path from 'path';
import { slash } from '../utils/normalize-path';

export interface WalkFilesEntry {
  relativePath: string;
  entryName: string;
  absolutePath: string;
}

export interface WalkFilesOptions {
  dot?: boolean;
  filter?: (entry: WalkFilesEntry) => boolean;
}

// Lightweight recursive file listing for hot paths that only need files
// relative to one directory. It avoids loading the full globby/fast-glob
// dependency graph when the caller has no glob patterns to expand.
export default async function walkFiles(
  directory: string,
  options: WalkFilesOptions = {}
): Promise<string[]> {
  const results: string[] = [];
  const visit = async (currentDirectory: string): Promise<void> => {
    const entries = await fs.promises.readdir(currentDirectory, {
      withFileTypes: true
    });
    await Promise.all(
      entries.map(async (entry) => {
        if (!options.dot && entry.name.startsWith('.')) return;
        const absolutePath = path.join(currentDirectory, entry.name);
        if (entry.isDirectory()) {
          await visit(absolutePath);
          return;
        }
        if (!entry.isFile()) return;
        const relativePath = slash(path.relative(directory, absolutePath));
        if (
          !options.filter ||
          options.filter({ relativePath, entryName: entry.name, absolutePath })
        ) {
          results.push(relativePath);
        }
      })
    );
  };
  await visit(directory);
  results.sort();
  return results;
}
