import type { BatfishConfig, BatfishReloadEvent } from '@israyyo/batfish-types';
import { readRouteManifest } from '../build/pages/route-manifest';
import getChunkHashes from '../shared/utils/get-chunk-hashes';
import type { BatfishRouteManifestEntry } from '../build/pages/route-manifest';

export interface DevReloadState {
  chunkHashes: Record<string, string>;
  routes: BatfishRouteManifestEntry[];
  routeSignature: string;
}

const IGNORED_CHUNKS = new Set(['manifest']);

function getRouteSignature(routes: BatfishRouteManifestEntry[]): string {
  return routes
    .map(
      (route) =>
        `${route.path}\u0000${route.chunkName}\u0000${route.is404 ? '1' : '0'}`
    )
    .sort()
    .join('\n');
}

export async function readDevReloadState(
  batfishConfig: BatfishConfig,
  stats: any
): Promise<DevReloadState> {
  const routes = await readRouteManifest(batfishConfig);
  return {
    chunkHashes: getChunkHashes(stats),
    routes,
    routeSignature: getRouteSignature(routes)
  };
}

export function createTargetedReloadEvent(
  previous: DevReloadState,
  current: DevReloadState
): BatfishReloadEvent {
  if (previous.routeSignature !== current.routeSignature) {
    return { type: 'reload' };
  }

  const previousHashes = previous.chunkHashes;
  const currentHashes = current.chunkHashes;
  const previousNames = Object.keys(previousHashes).filter(
    (name) => !IGNORED_CHUNKS.has(name)
  );
  const currentNames = Object.keys(currentHashes).filter(
    (name) => !IGNORED_CHUNKS.has(name)
  );
  if (previousNames.length === 0 || currentNames.length === 0) {
    return { type: 'reload' };
  }

  const previousNameSet = new Set(previousNames);
  const currentNameSet = new Set(currentNames);
  for (const name of previousNames) {
    if (!currentNameSet.has(name)) return { type: 'reload' };
  }

  const changedChunks: string[] = [];
  for (const name of currentNames) {
    if (
      !previousNameSet.has(name) ||
      previousHashes[name] !== currentHashes[name]
    ) {
      changedChunks.push(name);
    }
  }
  if (changedChunks.length === 0) {
    return { type: 'reload' };
  }

  const routesByChunk = new Map<string, BatfishRouteManifestEntry[]>();
  for (const route of current.routes) {
    const chunkRoutes = routesByChunk.get(route.chunkName) || [];
    chunkRoutes.push(route);
    routesByChunk.set(route.chunkName, chunkRoutes);
  }

  const routesToReload = new Set<string>();
  for (const chunkName of changedChunks) {
    const chunkRoutes = routesByChunk.get(chunkName);
    if (!chunkRoutes) {
      // A shared chunk changed, so every page may be affected.
      return { type: 'reload' };
    }
    for (const route of chunkRoutes) {
      // 404 pages can be served at arbitrary URLs, so reload all pages.
      if (route.is404) return { type: 'reload' };
      routesToReload.add(route.path);
    }
  }
  if (routesToReload.size === 0) {
    return { type: 'reload' };
  }
  return { type: 'reload', routes: Array.from(routesToReload).sort() };
}
