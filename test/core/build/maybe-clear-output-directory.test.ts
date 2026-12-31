import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import os from 'os';
import path from 'path';
import maybeClearOutputDirectory from '../../../packages/core/src/build/output/maybe-clear-output-directory';

describe('maybeClearOutputDirectory', () => {
  let root: string;
  let outDir: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-clear-output-'));
    outDir = path.join(root, 'output');
    fs.mkdirSync(outDir);
    fs.writeFileSync(path.join(outDir, 'index.html'), 'html');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('clears the output directory', async () => {
    await maybeClearOutputDirectory({
      emptyOutDir: true,
      outDir
    } as unknown as BatfishConfig);
    expect(fs.existsSync(outDir)).toBe(false);
  });

  test('does not clear the output directory, but still returns a Promise', async () => {
    await maybeClearOutputDirectory({
      emptyOutDir: false,
      outDir
    } as unknown as BatfishConfig);
    expect(fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')).toBe(
      'html'
    );
  });
});
