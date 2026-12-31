# ADR 0020: Static and stylesheet compilation helpers

## Context

After P19, `BuildOrchestrator` still assembled the static bundle compilation
and stylesheet compilation tasks inline, including their performance stage
wrappers. Those wrappers are independent from stage scheduling and progress
coordination, and their stage names/ordering had no focused unit coverage.

## Decision

- Add `cordis/helpers/build-compilation.ts` exporting `compileStaticBundle` and
  `compileStylesheets`.
- `compileStaticBundle` creates the static Rspack config, compiles it, and
  records the operation as the `compile-static` performance stage.
- `compileStylesheets` compiles stylesheets into the assets directory and
  records the operation as the `css-compile` performance stage.
- `BuildOrchestrator` keeps notifications, dependency collection, progress
  updates, and state assignment, while delegating the compilation calls and
  stage wrappers to the helper.

## Consequences

- Compilation stage names and wrapper behavior are unit-testable in isolation,
  including error propagation and `undefined` stylesheet results.
- Orchestrator compilation closures become smaller and avoid owning
  performance-stage plumbing directly.
- Existing output, HMR, progress, and build-cache behavior is unchanged.
