#!/usr/bin/env node

// Examples run this script instead of batfish.js to ensure that the dist/
// directory is available before they run. It is implemented in Node rather
// than a shell script so `npm run batfish` works on Windows, macOS, and Linux.

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const binDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(binDirectory, '..');

function run(command, args, options) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    ...options
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run(process.execPath, [path.join(repositoryRoot, 'scripts/build.ts')], {
  cwd: repositoryRoot
});

run(
  process.execPath,
  [path.join(binDirectory, 'batfish.js'), ...process.argv.slice(2)],
  { cwd: process.cwd() }
);
