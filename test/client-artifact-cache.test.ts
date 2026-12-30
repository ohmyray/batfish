'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  restoreClientArtifacts,
  saveClientArtifacts
} from '../packages/core/src/build/client-artifact-cache';

function createStats(assetNames: string[]): any {
  return {
    compilation: {
      getAssets: () => assetNames.map((name) => ({ name })),
      assets: Object.fromEntries(assetNames.map((name) => [name, {}]))
    }
  };
}

describe('client artifact cache', () => {
  let root: string;
  let temporaryDirectory: string;
  let assetsDirectory: string;
  let batfishConfig: any;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-client-cache-'));
    temporaryDirectory = path.join(root, 'tmp');
    assetsDirectory = path.join(root, 'dist');
    fs.mkdirSync(temporaryDirectory, { recursive: true });
    fs.mkdirSync(assetsDirectory, { recursive: true });
    fs.writeFileSync(
      path.join(temporaryDirectory, 'batfish-routes.json'),
      JSON.stringify([{ path: '/', chunkName: 'index', is404: false }])
    );
    fs.writeFileSync(path.join(assetsDirectory, 'app.js'), 'console.log(1);');
    fs.writeFileSync(
      path.join(assetsDirectory, 'assets.json'),
      JSON.stringify({ app: { js: 'app.js' } })
    );
    batfishConfig = { temporaryDirectory };
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function save() {
    return saveClientArtifacts({
      batfishConfig,
      assetsDirectory,
      stats: createStats(['app.js']),
      chunkHashes: { index: 'hash-1' }
    });
  }

  test('saves and restores assets, chunk hashes, and the route manifest', async () => {
    const key = await save();
    expect(key).toMatch(/^[a-f0-9]{64}$/);
    const cacheDirectory = path.join(
      temporaryDirectory,
      'client-cache',
      'v1',
      key!
    );
    expect(
      JSON.parse(
        fs.readFileSync(path.join(cacheDirectory, 'manifest.json'), 'utf8')
      ).files
    ).toEqual([
      { path: 'app.js', size: 15 },
      {
        path: 'assets.json',
        size: fs.statSync(path.join(assetsDirectory, 'assets.json')).size
      }
    ]);

    fs.rmSync(assetsDirectory, { recursive: true, force: true });
    fs.rmSync(path.join(temporaryDirectory, 'batfish-routes.json'));
    const restored = await restoreClientArtifacts({
      batfishConfig,
      key: key!,
      assetsDirectory
    });
    expect(restored).toEqual({ chunkHashes: { index: 'hash-1' } });
    expect(fs.readFileSync(path.join(assetsDirectory, 'app.js'), 'utf8')).toBe(
      'console.log(1);'
    );
    expect(
      fs.readFileSync(path.join(assetsDirectory, 'assets.json'), 'utf8')
    ).toBe(JSON.stringify({ app: { js: 'app.js' } }));
    expect(
      fs.readFileSync(
        path.join(temporaryDirectory, 'batfish-routes.json'),
        'utf8'
      )
    ).toContain('"chunkName":"index"');
  });

  test('keys the cache by asset contents and prunes stale bundles', async () => {
    const firstKey = await save();
    fs.writeFileSync(path.join(assetsDirectory, 'app.js'), 'console.log(2);');
    const secondKey = await save();
    fs.writeFileSync(path.join(assetsDirectory, 'app.js'), 'console.log(3);');
    const thirdKey = await save();
    expect(new Set([firstKey, secondKey, thirdKey]).size).toBe(3);
    const rootDirectory = path.join(temporaryDirectory, 'client-cache', 'v1');
    const cached = fs
      .readdirSync(rootDirectory, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(cached).toHaveLength(2);
    expect(cached).toContain(thirdKey);
  });

  test('returns undefined when the cache is missing, incomplete, or invalid', async () => {
    const key = await save();
    const cacheDirectory = path.join(
      temporaryDirectory,
      'client-cache',
      'v1',
      key!
    );
    fs.writeFileSync(path.join(cacheDirectory, 'app.js'), 'short');
    expect(
      await restoreClientArtifacts({
        batfishConfig,
        key: key!,
        assetsDirectory
      })
    ).toBeUndefined();

    fs.rmSync(cacheDirectory, { recursive: true, force: true });
    fs.rmSync(path.join(temporaryDirectory, 'batfish-routes.json'));
    expect(
      await saveClientArtifacts({
        batfishConfig,
        assetsDirectory,
        stats: createStats(['app.js']),
        chunkHashes: {}
      })
    ).toBeUndefined();
    expect(
      await restoreClientArtifacts({
        batfishConfig,
        key: '../escape',
        assetsDirectory
      })
    ).toBeUndefined();
  });
});
