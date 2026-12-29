'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import path from 'path';

export const ROUTE_MANIFEST_FILENAME = 'batfish-routes.json';

export interface BatfishRouteManifestEntry {
  path: string;
  chunkName: string;
  is404: boolean;
}

export function getRouteManifestPath(batfishConfig: BatfishConfig): string {
  return path.join(batfishConfig.temporaryDirectory, ROUTE_MANIFEST_FILENAME);
}

export async function readRouteManifest(
  batfishConfig: BatfishConfig
): Promise<BatfishRouteManifestEntry[]> {
  try {
    const raw = await fs.promises.readFile(
      getRouteManifestPath(batfishConfig),
      'utf8'
    );
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry) =>
          entry &&
          typeof entry.path === 'string' &&
          typeof entry.chunkName === 'string'
      )
      .map((entry) => ({
        path: entry.path,
        chunkName: entry.chunkName,
        is404: Boolean(entry.is404)
      }));
  } catch (error) {
    return [];
  }
}
