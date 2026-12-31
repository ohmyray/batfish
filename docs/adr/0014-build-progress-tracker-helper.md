# ADR 0014: Build progress tracker helper

## Context

`BuildOrchestrator` still inlined progress weights, percentage clamping,
completion state, and task timing notifications. These mechanics are unrelated
to build stage ordering and made the orchestrator harder to read and change.

## Decision

- Add `cordis/helpers/build-progress.ts` exporting
  `createBuildProgressTracker`.
- The tracker computes conditional weights for stylesheets, CSS inlining, and
  sitemap generation, exposes `report`, `complete`, `finish`, and generic
  `logTask`, and preserves existing notification text and progress rounding.
- `BuildOrchestrator` creates one tracker per run and delegates progress and
  task timing notifications to it. Stage ordering, incremental fast paths, and
  service calls remain unchanged.

## Consequences

- Progress math and task notification formatting are unit-testable without
  orchestrating a full build.
- `BuildOrchestrator` shrinks by about 37 lines and focuses on stage
  coordination.
- Rollback is local: inline the removed progress block back into the
  orchestrator and delete the helper.
