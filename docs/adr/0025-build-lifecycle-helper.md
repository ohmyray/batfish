# ADR 0025: Build lifecycle helper

## Context

After the compilation and output stage helpers were extracted,
`BuildOrchestrator` was still the owner of the remaining build lifecycle:
performance initialization, progress tracker setup, incremental state
inspection and up-to-date fast path, stage-helper calls, and final
event/progress/error handling. The Cordis service wrapper and orchestration
logic lived in the same module.

## Decision

- Add `cordis/helpers/build-lifecycle.ts` exporting `runBuildLifecycle`.
- The helper receives the service contracts plus `emitBeforeBuild` /
  `emitAfterBuild` callbacks. It owns the full lifecycle ordering:
  begin performance, emit `batfish/build/before`, create the progress tracker,
  schedule the starting notification, resolve the incremental plan and
  up-to-date fast path, invoke `runBuildCompilationStages` and
  `runBuildOutputStages`, then finalize performance, events, progress, and
  notifications; failures finalize performance and report the original error.
- `BuildOrchestrator` only registers the Cordis service, declares injections,
  and maps the service context to `runBuildLifecycle` inputs.

## Consequences

- The lifecycle sequencing, incremental fast path, stage fan-out, and error
  finalization are covered by focused unit tests with mocked stage helpers.
- `build-orchestrator.ts` drops from about 170 lines to about 50 lines and is
  a pure Cordis service adapter; build behavior, HMR hooks, progress labels,
  and performance stages remain unchanged.
