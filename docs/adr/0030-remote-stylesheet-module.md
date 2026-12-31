# ADR 0030: Remote stylesheet module

## Context

`compile-stylesheets.ts` still owned remote stylesheet cache policy and HTTP
fetching: on-disk cache paths keyed by URL hash, Cache-Control freshness,
ETag/Last-Modified revalidation, best-effort cache writes, and the in-process
processed stylesheet cache. These concerns are independent of local PostCSS
compilation and concatenation, and made the compiler module harder to scan.

## Decision

- Extract remote stylesheet loading and caching into
  `packages/core/src/build/css/remote-stylesheet.ts`:
  - `loadRemoteStylesheet` handles disk cache lookup, freshness, HTTP download,
    conditional revalidation, and cache persistence through `got`;
  - `getCachedRemoteStylesheet`, `cacheRemoteStylesheet`, and
    `clearRemoteStylesheetUrlCache` own the in-process processed item cache;
  - `getCacheControlMaxAgeMs` is exported for direct testing.
- `compile-stylesheets.ts` keeps URL detection, PostCSS absolute URL
  processing, and concatenation; it calls the remote module for fetching and
  processed-item caching.
- Add focused unit tests for Cache-Control parsing, in-memory caching, fresh
  disk reuse, ETag revalidation, and HTTP error behavior.

## Consequences

- `compile-stylesheets.ts` drops from 432 to about 300 lines, leaving one
  cohesive module for local/remote compilation orchestration.
- Remote cache directory layout, `BATFISH_CACHE_DIR`, URL hashing, HTTP
  headers/error messages, and `_clearUrlCache` behavior remain unchanged.
