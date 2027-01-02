import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  computeDirectoryFingerprint,
  getWebpackPersistentCacheFingerprint
} from '../../../packages/core/src/webpack/cache/persistent-cache-fingerprint';

describe('computeDirectoryFingerprint', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-cache-fp-'));
    fs.mkdirSync(path.join(root, 'nested'), { recursive: true });
    fs.writeFileSync(path.join(root, 'index.js'), 'module.exports = 1;');
    fs.writeFileSync(path.join(root, 'nested', 'config.json'), '{"a":1}');
    fs.writeFileSync(
      path.join(root, 'types.d.ts'),
      'export declare const a: 1;'
    );
    fs.writeFileSync(path.join(root, 'index.js.map'), '{}');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('is stable and changes when runtime source changes', () => {
    const first = computeDirectoryFingerprint([root]);
    expect(computeDirectoryFingerprint([root])).toBe(first);

    fs.writeFileSync(path.join(root, 'nested', 'config.json'), '{"a":2}');
    expect(computeDirectoryFingerprint([root])).not.toBe(first);
  });

  test('ignores declaration files and source maps', () => {
    const first = computeDirectoryFingerprint([root]);
    fs.writeFileSync(
      path.join(root, 'types.d.ts'),
      'export declare const a: 2;'
    );
    fs.writeFileSync(path.join(root, 'index.js.map'), '{"version":3}');
    expect(computeDirectoryFingerprint([root])).toBe(first);
  });

  test('combines multiple directories without duplicating files', () => {
    const single = computeDirectoryFingerprint([root]);
    const combined = computeDirectoryFingerprint([root, root]);
    expect(combined).toBe(single);
  });

  test('produces a stable 64-character persistent cache fingerprint', () => {
    const first = getWebpackPersistentCacheFingerprint();
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(getWebpackPersistentCacheFingerprint()).toBe(first);
  });
});
