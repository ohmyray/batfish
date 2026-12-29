'use strict';

export default function getChunkHashes(stats: any): Record<string, string> {
  const chunkHashes: Record<string, string> = {};
  try {
    const chunks = stats?.compilation?.chunks;
    if (!chunks) return chunkHashes;
    for (const chunk of chunks) {
      if (!chunk) continue;
      const name =
        chunk.name || (Array.isArray(chunk.names) ? chunk.names[0] : undefined);
      const hash =
        chunk.hash ||
        (chunk.contentHash &&
          (chunk.contentHash.javascript ||
            Object.values(chunk.contentHash)[0]));
      if (
        typeof name === 'string' &&
        name &&
        typeof hash === 'string' &&
        hash
      ) {
        chunkHashes[name] = hash;
      }
    }
  } catch (error) {
    // Chunk-level hashes are only used by incremental build/reload
    // optimizations; callers fall back to full work if unavailable.
  }
  return chunkHashes;
}
