import fs from 'fs';
import os from 'os';
import path from 'path';
import type { BatfishConfig } from '@israyyo/batfish-types';
import {
  readDevReloadState,
  createTargetedReloadEvent
} from '../../../packages/core/src/watch/targeted-reload';
import type { BatfishRouteManifestEntry } from '../../../packages/core/src/build/pages/route-manifest';

function createStats(chunks: Record<string, string>) {
  return {
    compilation: {
      chunks: Object.entries(chunks).map(([name, hash]) => ({ name, hash }))
    }
  };
}

describe('targeted development reloads', () => {
  let temporaryDirectory: string;

  beforeEach(() => {
    temporaryDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-targeted-reload-')
    );
  });

  afterEach(() => {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  async function getState(
    chunks: Record<string, string>,
    routes: BatfishRouteManifestEntry[]
  ) {
    fs.writeFileSync(
      path.join(temporaryDirectory, 'batfish-routes.json'),
      JSON.stringify(routes)
    );
    return readDevReloadState(
      { temporaryDirectory } as BatfishConfig,
      createStats(chunks)
    );
  }

  const routes: BatfishRouteManifestEntry[] = [
    { path: '/docs/', chunkName: 'docs', is404: false },
    { path: '/docs/about/', chunkName: 'docs-about', is404: false },
    { path: '/docs/404/', chunkName: 'not-found', is404: true }
  ];

  test('targets only the route whose chunk changed', async () => {
    const previous = await getState(
      { app: 'a1', manifest: 'm1', docs: 'd1', 'docs-about': 'b1' },
      routes
    );
    const current = await getState(
      { app: 'a1', manifest: 'm2', docs: 'd2', 'docs-about': 'b1' },
      routes
    );
    expect(createTargetedReloadEvent(previous, current)).toEqual({
      type: 'reload',
      routes: ['/docs/']
    });
  });

  test('falls back to a full reload when a shared chunk changes', async () => {
    const previous = await getState(
      { app: 'a1', manifest: 'm1', docs: 'd1' },
      routes
    );
    const current = await getState(
      { app: 'a2', manifest: 'm2', docs: 'd2' },
      routes
    );
    expect(createTargetedReloadEvent(previous, current)).toEqual({
      type: 'reload'
    });
  });

  test('falls back to a full reload when the route set changes', async () => {
    const previous = await getState(
      { app: 'a1', manifest: 'm1', docs: 'd1' },
      routes
    );
    const current = await getState(
      { app: 'a1', manifest: 'm2', docs: 'd2', 'docs-about': 'b2' },
      routes.slice(0, 2)
    );
    expect(createTargetedReloadEvent(previous, current)).toEqual({
      type: 'reload'
    });
  });

  test('falls back to a full reload for 404 route changes', async () => {
    const previous = await getState(
      { app: 'a1', manifest: 'm1', 'not-found': 'n1' },
      routes
    );
    const current = await getState(
      { app: 'a1', manifest: 'm2', 'not-found': 'n2' },
      routes
    );
    expect(createTargetedReloadEvent(previous, current)).toEqual({
      type: 'reload'
    });
  });

  test('falls back to a full reload when chunks are missing or only the manifest changed', async () => {
    const previous = await getState(
      { app: 'a1', manifest: 'm1', docs: 'd1' },
      routes
    );
    const manifestOnly = await getState(
      { app: 'a1', manifest: 'm2', docs: 'd1' },
      routes
    );
    expect(createTargetedReloadEvent(previous, manifestOnly)).toEqual({
      type: 'reload'
    });
    const missingChunks = await getState({}, routes);
    expect(createTargetedReloadEvent(previous, missingChunks)).toEqual({
      type: 'reload'
    });
  });

  test('supports contentHash-only chunks', async () => {
    const previous = await getState({}, routes.slice(0, 1));
    expect(previous.chunkHashes).toEqual({});
    const stats = {
      compilation: {
        chunks: [
          { names: ['docs'], contentHash: { javascript: 'hash-1' } },
          { name: 'app', contentHash: { javascript: 'hash-a' } }
        ]
      }
    };
    const state = await readDevReloadState(
      { temporaryDirectory } as BatfishConfig,
      stats
    );
    expect(state.chunkHashes).toEqual({
      docs: 'hash-1',
      app: 'hash-a'
    });
  });
});
