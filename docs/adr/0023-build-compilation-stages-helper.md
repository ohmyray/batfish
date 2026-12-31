# ADR 0023: Build compilation stages helper

## Context

`BuildOrchestrator` still contained the full compilation stage group:
preload scheduling, client compile/cache restore, static compilation, CSS
compilation, output clearing, parallel task progress, asset registration, page
cache planning, and deferred static compilation handling. This left the
orchestrator owning most of the build pipeline body.

## Decision

- Add `cordis/helpers/build-compilation-stages.ts` exporting
  `runBuildCompilationStages`.
- The helper receives service contracts, the progress tracker, dependency path
  set, incremental flags, and notification callback. It runs the compilation
  group in the existing order, records the same performance stages, and
  returns `{ renderPreparation, pageCacheOptions?, cssFilename?, clientCacheKey? }`.
- `BuildOrchestrator` keeps the incremental state check/fast path, starts the
  build progress notification, invokes the compilation helper, delegates
  post-compilation stages to `runBuildOutputStages`, and owns final
  lifecycle/performance finalization.

## Consequences

- Compilation stage ordering, preload behavior, client cache reuse, deferred
  static skipping, page-cache planning, and result propagation are covered by
  focused unit tests.
- `BuildOrchestrator` drops from about 361 to about 170 lines, leaving it as a
  thin coordinator for lifecycle, incremental fast path, and stage helpers.
- Existing HMR, output, progress, cache, and performance-report semantics are
  unchanged.
