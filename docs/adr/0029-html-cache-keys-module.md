# ADR 0029: HTML cache keys module

## Context

`html-cache.ts` combined two concerns: cache key computation (configuration,
inline scripts, CSS, asset manifests, per-route chunk hashes, cache root and
placeholder contracts) and page/template cache storage and restoration. The
key computation part also pulled in crypto, stable hashing, persistent cache
fingerprinting, and package-version lookup, making the storage module harder
to reason about.

## Decision

- Extract key computation and cache root/placeholder contracts into
  `packages/core/src/build/cache/html-cache-keys.ts`:
  - `computeHtmlCacheKey`, `computePageCacheKeys`;
  - `shouldUsePageCacheCssUrlPlaceholder`, placeholder constants;
  - `getPageCacheDirectory`, `getPageTemplateCacheDirectory`, `getCacheRoot`;
  - key input/rendered-entry types.
- Keep page cache storage, restoration, finalization, template conversion,
  pruning, and whole-output HTML cache in `html-cache.ts`.
- Re-export the extracted API from `html-cache.ts` so existing consumers and
  module mocks continue to use the same module path.

## Consequences

- `html-cache.ts` drops from 644 to about 420 lines, and key calculation is
  isolated from filesystem cache restoration.
- Cache versions (`v3`), placeholder formats, cache key inputs, and all
  existing module exports remain unchanged; existing cache and consumer tests
  pass without mock changes.
