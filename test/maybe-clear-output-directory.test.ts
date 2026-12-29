'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import os from 'os';
import path from 'path';
import maybeClearOutputDirectory from '../packages/core/src/build/maybe-clear-output-directory';

describe('maybeClearOutputDirectory', () => {
  let root: string;
  let outputDirectory: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-clear-output-'));
    outputDirectory = path.join(root, 'output');
    fs.mkdirSync(outputDirectory);
    fs.writeFileSync(path.join(outputDirectory, 'index.html'), 'html');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('clears the output directory', async () => {
    await maybeClearOutputDirectory({
      clearOutputDirectory: true,
      outputDirectory
    } as unknown as BatfishConfig);
    expect(fs.existsSync(outputDirectory)).toBe(false);
  });

  test('does not clear the output directory, but still returns a Promise', async () => {
    await maybeClearOutputDirectory({
      clearOutputDirectory: false,
      outputDirectory
    } as unknown as BatfishConfig);
    expect(
      fs.readFileSync(path.join(outputDirectory, 'index.html'), 'utf8')
    ).toBe('html');
  });
});
