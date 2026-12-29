import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// lint-staged appends staged filenames to the command, so this wrapper ignores
// extra arguments and regenerates the CLI docs after rebuilding everything.
run(process.execPath, [path.join(root, 'scripts/build.ts')]);
run(process.execPath, [path.join(root, 'packages/cli/dist/write-cli-doc.js')]);
run('git', ['add', 'docs/cli.md']);
