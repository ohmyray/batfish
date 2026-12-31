# ADR 0019: Client bundle task helpers

## Context

`BuildOrchestrator` still owned two coupled client-bundle workflows: compiling
the browser bundle, computing chunk hashes, persisting stats/client cache, and
restoring cached client artifacts with hit/miss/error outcomes plus performance
stage statuses. This cache fallback and ordering logic was only covered
indirectly through full build tests.

## Decision

- Add `cordis/helpers/build-client.ts` exporting `buildClientBundle` and
  `restoreClientBundle`.
- `buildClientBundle` wraps `bundle-client` as a performance stage, creates the
  client config, schedules the post-bundle module preload, compiles, computes
  chunk hashes, invokes an `onCompiled` hook before persistence (so dependency
  collection and notifications keep their existing order), writes webpack stats
  when requested, and saves incremental client artifacts as a
  `save-client-cache` stage.
- `restoreClientBundle` records `restore-client-cache` with `cached`, `skipped`
  (`{ restored: false }`), or `failed` statuses, returns restored chunk hashes
  and cache key on a hit, and converts restore errors into a miss result so the
  orchestrator falls back to compiling.
- `BuildOrchestrator` delegates both workflows to the helpers and keeps
  progress coordination, notifications, and cache-key state updates.

## Consequences

- Client compile/cache ordering and restore fallback behavior is unit-testable
  without a full Cordis build.
- Performance stage semantics for cache outcomes stay identical while living
  next to the cache logic they describe.
- `BuildOrchestrator` shrinks modestly and imports no chunk-hash helper
  directly; rollback is local to the orchestrator and the new helper/tests.
