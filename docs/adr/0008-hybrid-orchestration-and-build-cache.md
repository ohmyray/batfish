# ADR 0008: Hybrid orchestration and build cache service

## Context

After P6 and P7 the build pipeline had separate render, optimize, and eco
plugins, but `BuildOrchestrator` still imported build-state and client-cache
modules directly and owned incremental cache persistence. The original target
architecture described `BuildOrchestrator` as emitting only lifecycle events,
while the current pipeline needs ordered stages, return values, progress
accounting, and error propagation. Forcing the remaining stages through an
unordered broadcast bus would make ordering and failure semantics worse.

## Decision

- Adopt a hybrid model explicitly:
  - **Services orchestrate work with results**: `batfishRender`,
    `batfishOptimize`, `batfishEco`, `batfishBuildCache`, and the existing
    capability services remain typed, ordered calls.
  - **EventBus only broadcasts**: `batfishEvents` emits `before|after`
    notifications for observers; it is not used for return values or ordered
    pipeline dependencies.
  - `BuildOrchestrator` remains the coordinator for build ordering, progress
    weights, incremental planning, and lifecycle boundaries.
- Add `BatfishBuildCache` (`batfishBuildCache`) as the service boundary for
  incremental build state and client artifact caches:
  - `checkBuildState` returns a normalized summary (`upToDate`,
    `canDeferStatic`, `canReuseClient`, `clientCacheKey`, and previous
    dependency paths);
  - `saveBuildState` persists state after a build;
  - `saveClientArtifacts` and `restoreClientArtifacts` proxy browser artifact
    cache operations.
- `BuildOrchestrator` injects `batfishBuildCache` and no longer dynamically
  imports `build-state` or `client-artifact-cache`. Existing modules and test
  mocks remain intact as compatibility implementations.

## Consequences

- Cache persistence is testable through a typed service and can later be
  replaced without editing orchestration logic.
- The orchestrator is smaller and has fewer hidden dynamic imports, while
  build ordering and progress semantics remain centralized and deterministic.
- This intentionally does not reach a pure event-pipeline design. If a future
  stage needs ordered plugin hooks, it should introduce a typed phase contract
  rather than overloading `batfishEvents`.
