'use strict';

import fs from 'fs';
import pify from 'pify';

// Write a file only when its content changes. Avoids bumping mtimes of
// generated modules that watchers (Rspack, chokidar) are listening to.
async function writeFileIfChanged(
  filePath: string,
  content: string
): Promise<void> {
  try {
    const existing = await pify(fs.readFile)(filePath, 'utf8');
    if (existing === content) return;
  } catch (error) {
    // Missing or unreadable files are simply written below.
  }
  await pify(fs.writeFile)(filePath, content);
}

export default writeFileIfChanged;
