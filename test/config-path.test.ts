'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  DEFAULT_CONFIG_FILENAMES,
  resolveConfigPath
} from '../packages/cli/src/config-path';
import { asMock } from './test-util/mock';
const mockfs = asMock(fs);

describe('resolveConfigPath', () => {
  let cwd: string;

  beforeEach(() => {
    cwd = mockfs.mkdtempSync(path.join(os.tmpdir(), 'batfish-config-'));
  });

  afterEach(() => {
    mockfs.rmSync(cwd, { recursive: true, force: true });
  });

  test('falls back to batfish.config.js when no config exists', () => {
    expect(resolveConfigPath(undefined, cwd)).toBe(
      path.join(cwd, 'batfish.config.js')
    );
  });

  test('discovers TypeScript and ESM configuration files', () => {
    for (const filename of [
      'batfish.config.ts',
      'batfish.config.mts',
      'batfish.config.mjs',
      'batfish.config.cjs'
    ]) {
      mockfs.writeFileSync(
        path.join(cwd, filename),
        'export default () => ({});'
      );
      expect(resolveConfigPath(undefined, cwd)).toBe(path.join(cwd, filename));
      mockfs.rmSync(path.join(cwd, filename));
    }
    expect(DEFAULT_CONFIG_FILENAMES).toEqual([
      'batfish.config.js',
      'batfish.config.ts',
      'batfish.config.mts',
      'batfish.config.mjs',
      'batfish.config.cjs'
    ]);
  });

  test('prefers batfish.config.js when multiple configs exist', () => {
    mockfs.writeFileSync(path.join(cwd, 'batfish.config.ts'), '');
    mockfs.writeFileSync(path.join(cwd, 'batfish.config.js'), '');
    expect(resolveConfigPath(undefined, cwd)).toBe(
      path.join(cwd, 'batfish.config.js')
    );
  });

  test('resolves explicit relative and absolute config paths', () => {
    expect(resolveConfigPath('config/batfish.mts', cwd)).toBe(
      path.join(cwd, 'config/batfish.mts')
    );
    const absolute = path.join(cwd, 'custom.ts');
    expect(resolveConfigPath(absolute, cwd)).toBe(absolute);
  });
});
