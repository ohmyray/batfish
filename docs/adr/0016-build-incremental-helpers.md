# ADR 0016: Build incremental helpers

## Context

`BuildOrchestrator` still contained compiler dependency collection and inline
incremental state branching (fast-path flag, static deferral, reusable client
cache key, dependency carry-over). These rules are easy to test in isolation
and had grown inside the orchestration loop.

## Decision

- Add `cordis/helpers/build-incremental.ts` exporting
  `createIncrementalBuildPlan` and `collectCompilerDependencies`.
- `createIncrementalBuildPlan` normalizes optional build state into
  `{ upToDate, canDeferStatic, reusableClientCacheKey?, dependencies }`,
  copies dependency paths, and disables client-cache reuse when webpack stats
  output is requested.
- `collectCompilerDependencies` moves the existing defensive collection of
  `fileDependencies`, `buildDependencies`, and `contextDependencies` from
  stats into a target set.
- `BuildOrchestrator` uses the helper when processing incremental state and
  when collecting dependencies after client/static compiles. The stage order
  and early-return behavior remain unchanged.

## Consequences

- Incremental fast-path rules and dependency parsing are unit-testable without
  running a build or mocking the full Cordis context.
- `BuildOrchestrator` drops to 439 lines and no longer owns the incremental
  decision details beyond applying the resulting plan.
- Rollback is local: inline the two helpers back into the orchestrator and
  remove the helper file and tests.
