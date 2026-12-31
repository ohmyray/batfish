# ADR 0028: CSS build cache module

## Context

`compile-stylesheets.ts` mixed four concerns: remote stylesheet fetching and
HTML/CSS processing, local PostCSS and Lightning CSS compilation,
concatenation/hashing/writing, and incremental CSS build cache eligibility,
key computation, restore, and two-entry pruning. The cache policy added ~180
lines to an already large compiler module and was only tested indirectly.

## Decision

- Extract incremental CSS cache policy into
  `packages/core/src/build/css/css-build-cache.ts`:
  - `resolveCssBuildCacheDirectory` combines eligibility, literal stylesheet
    validation, cache key computation, and cache root resolution;
  - `restoreCssCache`, `saveCssCache`, and `copyDirectoryFiles` own cache file
    transfer;
  - `CSS_CACHE_VERSION` and cache pruning behavior remain unchanged.
- `compile-stylesheets.ts` keeps only compilation orchestration and calls the
  cache module for the incremental fast path.
- Add focused unit tests for eligibility, key stability/invalidation, restore,
  and pruning.

## Consequences

- `compile-stylesheets.ts` drops from 593 to about 430 lines, with cache policy
  isolated behind a small module and covered directly by unit tests.
- Compilation output, cache version (`v2`), cache directory layout, pruning
  limit, and staging cleanup remain unchanged.
