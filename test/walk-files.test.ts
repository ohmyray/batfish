'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import walkFiles from '../packages/core/src/shared/walk-files';

describe('walkFiles', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-walk-files-'));
    fs.mkdirSync(path.join(root, 'nested'), { recursive: true });
    fs.mkdirSync(path.join(root, '.hidden-dir'), { recursive: true });
    fs.writeFileSync(path.join(root, 'b.txt'), 'b');
    fs.writeFileSync(path.join(root, 'a.html'), 'a');
    fs.writeFileSync(path.join(root, 'nested', 'c.html'), 'c');
    fs.writeFileSync(path.join(root, '.hidden.txt'), 'hidden');
    fs.writeFileSync(path.join(root, '.hidden-dir', 'd.txt'), 'd');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('lists files recursively in sorted order and skips dotfiles', async () => {
    await expect(walkFiles(root)).resolves.toEqual([
      'a.html',
      'b.txt',
      'nested/c.html'
    ]);
  });

  test('supports filtering and optional dotfiles', async () => {
    await expect(
      walkFiles(root, {
        filter: ({ relativePath }) => relativePath.endsWith('.html')
      })
    ).resolves.toEqual(['a.html', 'nested/c.html']);
    await expect(walkFiles(root, { dot: true })).resolves.toEqual([
      '.hidden-dir/d.txt',
      '.hidden.txt',
      'a.html',
      'b.txt',
      'nested/c.html'
    ]);
  });
});
