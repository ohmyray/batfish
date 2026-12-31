# ADR 0007: OptimizePlugin

## Context

After P6 the orchestrator still owned post-render optimizations: inlining CSS
into rendered HTML and finalizing the incremental HTML page cache. Those tasks
are independent of compilation and incremental planning, but they need render
metadata (`renderedFiles`, `renderedPages`, `manifestJs`, `cssUrl`, and page
cache directory) produced by the render stage.

## Decision

- Add `OptimizePlugin` (`batfishOptimize`) with the `optimize(options)` service
  contract. It receives the validated config, CSS filename, render metadata,
  page cache directory, and inline-CSS decision from the orchestrator.
- `OptimizePlugin` owns:
  - CSS inlining through `batfishHtml.inlineCss` when `shouldInlineCss` is
    true, pages were rendered, and the template cache did not already inline
    CSS;
  - finalizing the incremental HTML page cache through
    `html-cache.finalizeRenderedHtml` when render metadata is available;
  - the exact notification messages previously emitted by the orchestrator,
    and `batfish/optimize/before|after` events through `batfishEvents`.
- `batfishOptimize.optimize` returns a `BatfishOptimizeResult` describing which
  steps ran. Progress weight accounting and build-state persistence stay in
  `BuildOrchestrator` so the plugin does not need to know progress internals.
- Production/default composition becomes `[BatfishOutput, RenderPlugin,
  OptimizePlugin, EcoPlugin, BatfishBuildOrchestrator]`; development remains
  `[HMRBridge, DevServerPlugin]`.

## Consequences

- CSS inlining and page-cache finalization can be tested and replaced without
  touching the orchestrator; notification order remains compatible with
  existing CLI snapshots.
- Rollback is local: remove `OptimizePlugin` from the production profile and
  call `batfishHtml.inlineCss` / `html-cache.finalizeRenderedHtml` directly in
  the orchestrator again. Existing `batfishHtml` and `html-cache` modules are
  unchanged.
