# ADR 0022: Post-compilation output stages helper

## Context

After P21, `BuildOrchestrator` still contained the entire post-compilation stage
sequence: measured render, outcome consumption, optimize/CSS-inline progress,
optional sitemap, temp cleanup, and incremental build-state persistence. That
sequential block coupled progress ordering and performance stage wrappers
directly into the orchestrator.

## Decision

- Add `cordis/helpers/build-output-stages.ts` exporting
  `runBuildOutputStages`.
- The helper executes the post-compilation stages in the existing order,
  preserves task/progress notifications, `render-html` / `optimize-html` /
  `generate-sitemap` / `cleanup-temp` / `save-build-state` performance stages,
  and delegates outcome normalization to `createRenderOutcome`.
- `BuildOrchestrator` passes its service contracts, render preparation state,
  progress tracker, dependency state, and notification callback to the helper,
  then performs the final build completion/finalization steps.

## Consequences

- Stage ordering, optional sitemap/state-persistence branches, inline progress
  completion, and failure short-circuiting are unit-testable without a full
  Cordis runtime.
- `BuildOrchestrator` drops from about 442 to about 361 lines and stays focused
  on setup, compilation tasks, incremental fast path, and build finalization.
- Existing output, HMR, cache, progress, and performance-report behavior is
  preserved.
