# ADR 0027: Dev server lifecycle helper

## Context

`DevServerPlugin` contained the full development startup procedure inside a
single async function: parallel port check, CSS compilation, asset copying,
webpack watcher startup, dev server startup, HMR attachment, watcher
registration, readiness gating on the first compile, and idempotent cleanup.
That made the Cordis plugin large and left startup/cleanup ordering covered
only through heavily mocked integration tests.

## Decision

- Add `cordis/helpers/dev-server-lifecycle.ts` exporting
  `runDevServerLifecycle`.
- The helper receives the dev-related service contracts plus
  `registerCleanup`, `onFirstCompile`, and `emitReady` callbacks. It preserves
  the existing startup order and overlap:
  - register the cleanup stack and start the port check before clearing output;
  - clear output, emit progress/notifications, start CSS compile, asset copy,
    and webpack watcher in parallel;
  - start the dev server at the resolved port, attach HMR, register CSS/asset
    watchers, then emit the compile progress event;
  - announce ready once when both the server is running and the first compile
    has completed;
  - report errors through the reporter and stop all acquired resources.
- `DevServerPlugin` keeps only Cordis service registration, `startPromise`
  memoization, and mapping context effects/events to the helper callbacks.

## Consequences

- Dev startup sequencing, cleanup idempotence, failure handling, and
  cleanup-during-startup behavior are covered by focused unit tests.
- The plugin drops from about 160 lines to about 60 lines while preserving HMR
  attachment/detachment and `batfish/start/ready` semantics.
