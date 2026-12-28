'use strict';

import fs from 'fs';
import path from 'path';

type RemoveOptions = { cwd?: string };

function resolveTarget(target: string, options: RemoveOptions): string {
  return options.cwd && !path.isAbsolute(target)
    ? path.resolve(options.cwd, target)
    : target;
}

export async function removePath(
  targets: string | string[],
  options: RemoveOptions = {}
): Promise<void> {
  const list = Array.isArray(targets) ? targets : [targets];
  await Promise.all(
    list.map((target) =>
      fs.promises.rm(resolveTarget(target, options), {
        recursive: true,
        force: true
      })
    )
  );
}

export function removeDottedEntriesSync(directory: string): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch (error: any) {
    if (error && error.code === 'ENOENT') return;
    throw error;
  }
  for (const entry of entries) {
    if (entry.name.includes('.')) {
      fs.rmSync(path.join(directory, entry.name), {
        recursive: true,
        force: true
      });
    }
  }
}
